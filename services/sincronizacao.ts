import type { ConfigPluggy } from '@/lib/pluggy-config'
import { diasParaVencerAutorizacao, ErroPluggy, type ClientePluggy } from './pluggy/cliente'
import { mapearConta, mapearFatura, mapearInvestimento, mapearTransacao } from './pluggy/mapeadores'
import { diaLocal } from '@/lib/financas/classificar'
import type { BancoRepo } from './banco-repo'

// Lê o Pluggy e grava no Supabase. Só faz upsert: nunca apaga nada.
// Resultado traz apenas contagens e avisos, nunca valores ou dados de contas.

export type ResultadoSync =
  | { ok: true; contas: number; transacoes: number; faturas: number; investimentos: number; diasParaVencer: number | null }
  | { ok: false; motivo: 'autorizacao_vencida'; status: string }
  // Conexão nova: o Pluggy ainda está lendo o banco. Nada foi marcado como lido; o cron de pendentes tenta de novo.
  | { ok: false; motivo: 'aguardando_pluggy'; status: string }

// Estados do item em que o Pluggy ainda está lendo o banco: as listas podem vir vazias ou incompletas.
const STATUS_LENDO = new Set(['UPDATING', 'LOGIN_IN_PROGRESS'])

const DIA_MS = 86_400_000
const JANELA_PRIMEIRA_LEITURA_DIAS = 90
// Nas leituras seguintes, relê alguns dias para pegar lançamentos que mudam de pendente para efetivado.
const JANELA_REPASSE_DIAS = 15

// Depois de pedir ao Pluggy que leia o banco, espera até 8 x 3 s (24 s) ele terminar; passado isso, lê o que houver.
const ESPERAS_APOS_PEDIR = 8
const PAUSA_ENTRE_ESPERAS_MS = 3000
const esperarDeVerdade = (ms: number) => new Promise<void>((ok) => setTimeout(ok, ms))

type Dependencias = {
  cliente: ClientePluggy
  repo: BancoRepo
  config: ConfigPluggy
  agora?: () => number
  // Antes de ler, pede ao Pluggy que busque dados novos no banco e espera um pouco. Nunca derruba a leitura.
  atualizarAntes?: boolean
  // Troca a pausa real por outra função (usado nos testes).
  esperar?: (ms: number) => Promise<void>
}

// Melhor esforço: se o Pluggy recusar (plano da demo, autorização, banco fora do ar), a leitura segue com o que ele já tem.
// Só o status do erro vai para o log, nunca a mensagem nem o id da conexão.
async function pedirAtualizacaoAoPluggy(cliente: ClientePluggy, esperar: (ms: number) => Promise<void>): Promise<void> {
  try {
    const antes = await cliente.buscarItem()
    const item = STATUS_LENDO.has(antes.status) ? antes : await cliente.pedirAtualizacao()
    if (!STATUS_LENDO.has(item.status)) return
    for (let i = 0; i < ESPERAS_APOS_PEDIR; i++) {
      await esperar(PAUSA_ENTRE_ESPERAS_MS)
      if (!STATUS_LENDO.has((await cliente.buscarItem()).status)) return
    }
  } catch (e) {
    console.error('O Pluggy não aceitou o pedido de atualização:', e instanceof ErroPluggy ? `erro ${e.status}` : 'erro desconhecido')
  }
}

export async function sincronizar({ cliente, repo, config, agora = Date.now, atualizarAntes = false, esperar = esperarDeVerdade }: Dependencias): Promise<ResultadoSync> {
  if (atualizarAntes) await pedirAtualizacaoAoPluggy(cliente, esperar)
  const inicio = agora()
  const stamp = new Date(inicio).toISOString()

  const item = await cliente.buscarItem()
  const dias = diasParaVencerAutorizacao(item, inicio)
  const casaId = await repo.obterCasaId(config.itemId)
  const conexao = await repo.salvarConexao(casaId, {
    pluggyItemId: config.itemId,
    apelido: item.connector?.name?.trim() || 'Meu Pluggy',
    status: item.status,
    autorizacaoExpiraEm: item.consentExpiresAt ?? null,
  })

  // Autorização vencida: o Pluggy devolve listas vazias. Avisa em vez de "sincronizar nada".
  if (dias !== null && dias < 0) {
    return { ok: false, motivo: 'autorizacao_vencida', status: item.status }
  }

  // Primeira leitura com o Pluggy ainda lendo: não marca como lida (senão ficaria "pronta" e vazia).
  if (!conexao.leituraAnterior && STATUS_LENDO.has(item.status)) {
    return { ok: false, motivo: 'aguardando_pluggy', status: item.status }
  }

  const janelaDias = conexao.leituraAnterior ? JANELA_REPASSE_DIAS : JANELA_PRIMEIRA_LEITURA_DIAS
  const dateFrom = new Date(inicio - janelaDias * DIA_MS).toISOString().slice(0, 10)

  const contas = await cliente.listarContas()
  const ids = await repo.salvarContas(contas.map((c) => mapearConta(c, casaId, conexao.id, stamp)))

  // Cada conta pode estar num espaço diferente do da conexão (se foi movida): o que vem dela fica junto com ela.
  const casaDeCadaConta = await repo.casaDasContas([...ids.values()])

  let transacoes = 0
  let faturas = 0
  for (const conta of contas) {
    const contaId = ids.get(conta.id)
    if (!contaId) continue
    const casaDaConta = casaDeCadaConta.get(contaId) ?? casaId
    const txs = await cliente.listarTransacoes(conta.id, { dateFrom })
    transacoes += await repo.salvarTransacoes(txs.map((t) => mapearTransacao(t, casaDaConta, contaId, stamp)))
    if (conta.type === 'CREDIT') {
      const fs = await cliente.listarFaturas(conta.id)
      faturas += await repo.salvarFaturas(fs.map((f) => mapearFatura(f, casaDaConta, contaId, stamp)))
    }
  }

  const invs = await cliente.listarInvestimentos()
  const idsInvestimentos = await repo.salvarInvestimentos(
    invs.map((i) => mapearInvestimento(i, casaId, conexao.id, stamp)),
  )
  const investimentos = idsInvestimentos.size

  // Cada investimento pode estar num espaço diferente do da conexão (se foi movido): o retrato diário fica junto com ele.
  const casaDeCadaInvestimento = await repo.casaDosInvestimentos([...idsInvestimentos.values()])

  // Um retrato por investimento por dia (dia de São Paulo): é o que permite mostrar a evolução.
  const dia = diaLocal(stamp)
  await repo.salvarHistoricoInvestimentos(
    invs.flatMap((i) => {
      const id = idsInvestimentos.get(i.id)
      if (!id) return []
      return [{ casa_id: casaDeCadaInvestimento.get(id) ?? casaId, investimento_id: id, dia, saldo: i.balance ?? 0, valor_aplicado: i.amountOriginal ?? null }]
    }),
  )

  await repo.marcarLeitura(conexao.id, stamp)
  return { ok: true, contas: contas.length, transacoes, faturas, investimentos, diasParaVencer: dias }
}

export type ResultadoVariasConexoes = {
  ok: boolean // só é true se TODAS as conexões foram lidas
  conexoes: { posicao: number; resultado: ResultadoSync | { ok: false; motivo: 'falha' } }[]
}

// Uma conexão por banco, lidas em paralelo (cabe no tempo do cron). Se uma falhar ou vencer a autorização, as outras continuam.
// Nunca devolve o id da conexão nem mensagens de erro: só a posição na lista e o resultado.
export async function sincronizarTodas(
  config: ConfigPluggy,
  criar: (itemId: string) => Omit<Dependencias, 'config'>,
): Promise<ResultadoVariasConexoes> {
  const feitos = await Promise.allSettled(config.itemIds.map((itemId) => sincronizar({ ...criar(itemId), config: { ...config, itemId } })))
  const conexoes = feitos.map((f, posicao) => {
    if (f.status === 'fulfilled') return { posicao, resultado: f.value }
    console.error(`Falha ao sincronizar a conexão ${posicao + 1}:`, f.reason instanceof Error ? f.reason.message : 'erro desconhecido')
    return { posicao, resultado: { ok: false as const, motivo: 'falha' as const } }
  })
  return { ok: conexoes.every((c) => c.resultado.ok), conexoes }
}
