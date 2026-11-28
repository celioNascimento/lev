import { trechoDaPessoa } from '@/lib/financas/interna'
import { normalizarTexto } from '@/lib/financas/classificar'
import type { RespostaAcao } from './personalizacao'

// Dinheiro que não saiu da casa: saque (vira entrada na conta Dinheiro) e Pix para alguém da casa.
// Nada aqui altera a movimentação do banco; só grava a marca e, no saque, cria a entrada manual.

export type TransferenciasRepo = {
  obterCasaId(): Promise<string | null>
  // Movimentação visível para a pessoa (RLS).
  transacao(id: string): Promise<{ descricao: string; valor: number; dataISO: string; contaTipo: 'BANK' | 'CREDIT'; manual: boolean } | null>
  // Conta manual (corrente) visível para a pessoa.
  contaManual(id: string): Promise<boolean>
  marca(transacaoId: string): Promise<{ id: string; contrapartidaId: string | null } | null>
  pessoas(): Promise<{ id: string; trecho: string }[]>
  criarMarca(casaId: string, transacaoId: string): Promise<string>
  definirContrapartida(marcaId: string, contrapartidaId: string): Promise<void>
  criarEntradaNoDinheiro(casaId: string, contaId: string, valor: number, dataISO: string): Promise<string>
  apagarMarca(marcaId: string): Promise<void>
  // Só apaga lançamento manual.
  apagarLancamentoManual(id: string): Promise<void>
  criarPessoa(casaId: string, trecho: string): Promise<void>
  apagarPessoa(id: string): Promise<void>
}

const NAO_AUTORIZADO: RespostaAcao = { ok: false, erro: 'Não foi possível confirmar o seu acesso. Entre de novo.' }
const ID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
const idValido = (v: unknown): v is string => typeof v === 'string' && ID.test(v)

async function tentar(f: () => Promise<RespostaAcao>): Promise<RespostaAcao> {
  try {
    return await f()
  } catch (e) {
    console.error('falha ao marcar transferência interna:', e instanceof Error ? e.message : 'erro desconhecido')
    return { ok: false, erro: 'Não foi possível salvar agora. Tente de novo em instantes.' }
  }
}

// Só movimentações que vieram do banco, numa conta corrente, podem ser marcadas.
async function doBanco(repo: ManualOuBanco, transacaoId: string) {
  const t = await repo.transacao(transacaoId)
  return t && t.contaTipo === 'BANK' && !t.manual ? t : null
}
type ManualOuBanco = Pick<TransferenciasRepo, 'transacao'>

// Saque: a saída do banco deixa de ser gasto e entra o mesmo valor na conta Dinheiro, para não contar duas vezes.
// Pode ser repetido sem estragar: se a marca já existe, só falta a entrada, que é criada uma vez.
export function marcarSaque(repo: TransferenciasRepo, e: { transacaoId: unknown; contaDestinoId: unknown }): Promise<RespostaAcao> {
  return tentar(async () => {
    if (!idValido(e.transacaoId)) return { ok: false, erro: 'Movimentação não encontrada.' }
    if (!idValido(e.contaDestinoId)) return { ok: false, erro: 'Escolha a conta Dinheiro.' }
    const casaId = await repo.obterCasaId()
    if (!casaId) return NAO_AUTORIZADO
    const t = await doBanco(repo, e.transacaoId)
    if (!t) return { ok: false, erro: 'Só dá para marcar movimentações do banco.' }
    if (t.valor >= 0) return { ok: false, erro: 'Saque é uma saída da conta.' }
    if (!(await repo.contaManual(e.contaDestinoId))) return { ok: false, erro: 'Escolha uma conta criada por você, como Dinheiro.' }

    const existente = await repo.marca(e.transacaoId)
    if (existente?.contrapartidaId) return { ok: true }
    const marcaId = existente?.id ?? (await repo.criarMarca(casaId, e.transacaoId))
    const entrada = await repo.criarEntradaNoDinheiro(casaId, e.contaDestinoId, Math.abs(t.valor), t.dataISO)
    await repo.definirContrapartida(marcaId, entrada)
    return { ok: true }
  })
}

// Pix para (ou de) alguém da casa: vale para todas as movimentações com o mesmo nome.
export function marcarPessoaDaCasa(repo: TransferenciasRepo, e: { transacaoId: unknown }): Promise<RespostaAcao> {
  return tentar(async () => {
    if (!idValido(e.transacaoId)) return { ok: false, erro: 'Movimentação não encontrada.' }
    const casaId = await repo.obterCasaId()
    if (!casaId) return NAO_AUTORIZADO
    const t = await doBanco(repo, e.transacaoId)
    if (!t) return { ok: false, erro: 'Só dá para marcar movimentações do banco.' }
    const trecho = trechoDaPessoa(t.descricao)
    if (!trecho) return { ok: false, erro: 'Essa movimentação não traz o nome da pessoa.' }
    if ((await repo.pessoas()).some((p) => p.trecho === trecho)) return { ok: true }
    await repo.criarPessoa(casaId, trecho)
    return { ok: true }
  })
}

// Desfaz a marca desta movimentação: apaga a entrada criada no saque, ou tira a pessoa da casa.
export function desfazerInterna(repo: TransferenciasRepo, e: { transacaoId: unknown }): Promise<RespostaAcao> {
  return tentar(async () => {
    if (!idValido(e.transacaoId)) return { ok: false, erro: 'Movimentação não encontrada.' }
    if (!(await repo.obterCasaId())) return NAO_AUTORIZADO
    const marca = await repo.marca(e.transacaoId)
    if (marca) {
      if (marca.contrapartidaId) await repo.apagarLancamentoManual(marca.contrapartidaId)
      await repo.apagarMarca(marca.id)
      return { ok: true }
    }
    const t = await repo.transacao(e.transacaoId)
    if (!t) return { ok: false, erro: 'Movimentação não encontrada.' }
    const descricao = normalizarTexto(t.descricao)
    const dela = (await repo.pessoas()).filter((p) => descricao.includes(p.trecho))
    if (dela.length === 0) return { ok: false, erro: 'Não há nada para desfazer nesta movimentação.' }
    for (const p of dela) await repo.apagarPessoa(p.id)
    return { ok: true }
  })
}
