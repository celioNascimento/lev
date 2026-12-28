import type { SupabaseClient } from '@supabase/supabase-js'
import type { OrigemDoPedido } from '@/lib/muse/agenda-pedidos'
import { GRUPOS } from '@/lib/financas/categorias'
import { comFiltroDeEspaco } from '@/lib/supabase/filtro-espaco'
import type { PedidoDeAgenda } from '@/lib/muse/respostas'
import type { CompromissoDoMuse, NovoPedido, PedidosRepo } from './muse-pedidos'
import { listarContasAPagar } from './contas-a-pagar-repo'
import { carregarCategorias } from './personalizacao-repo'
import { registrosDeKm } from '@/lib/veiculos/km'
import { listarKmDoVeiculo, listarKmDosServicos } from './veiculo-km-repo'
import { listarPlanos } from './veiculo-manutencao-repo'
import { listarVencimentosDoVeiculo } from './veiculo-vencimentos-repo'
import { listarVeiculos } from './veiculos-repo'

// Tudo aqui usa o cliente de SERVIÇO: `muse_pedidos` não tem política para o navegador. Quem chama já conferiu a chave do Muse
// e passa a chave, a pessoa e a casa que vêm do banco, nunca do corpo do pedido.

// `veiculos(apelido)` traz só o apelido do veículo do pedido (nunca id, placa, marca nem modelo).
// Todas as colunas do pedido (`*`), como em muse-decisoes-repo: assim as colunas do pedido de novo valor de conta (conta_id, competencia,
// alcance, valor_anterior; docs/passagem-contas-valor-do-mes.md) vêm quando existem e, antes da migration, nada quebra. Só o que está em
// `paraPedido` sai daqui (nunca a chave, a conexão, a pessoa nem a casa).
const COLUNAS = '*, veiculos(apelido)'

type Linha = {
  id: string
  acao: string
  titulo: string | null
  dia: string | null
  hora_inicio: string | null
  hora_fim: string | null
  local: string | null
  compromisso_id: string | null
  valor: number | string | null
  grupo: string | null
  sub: string | null
  nota: string | null
  km: number | null
  quantidade: number | string | null
  tanque_cheio: boolean | null
  itens: string[] | null
  tipo_vencimento: string | null
  conta_id?: string | null
  competencia?: string | null
  alcance?: string | null
  valor_anterior?: number | string | null
  expira_em: string
  decisao: string | null
  veiculos: { apelido: string } | { apelido: string }[] | null
}

const ACOES = ['criar', 'excluir', 'conta', 'gasto', 'plano', 'km', 'abastecimento', 'servico', 'vencimento', 'valor_conta'] as const
const acaoDe = (a: string): PedidoDeAgenda['acao'] => (ACOES as readonly string[]).includes(a) ? (a as PedidoDeAgenda['acao']) : 'criar'

// O embed pode vir como objeto ou como lista de um item, conforme a relação; sem veículo = nulo.
const apelidoDe = (v: Linha['veiculos']): string | null => (Array.isArray(v) ? (v[0]?.apelido ?? null) : (v?.apelido ?? null))

// O banco devolve "HH:MM:SS"; o app e o Muse falam "HH:MM".
const hhmm = (h: string | null) => (h ? h.slice(0, 5) : null)

const paraPedido = (l: Linha): PedidoDeAgenda => ({
  id: l.id,
  acao: acaoDe(l.acao),
  titulo: l.titulo,
  dia: l.dia,
  horaInicio: hhmm(l.hora_inicio),
  horaFim: hhmm(l.hora_fim),
  local: l.local,
  compromissoId: l.compromisso_id,
  valor: l.valor === null ? null : Number(l.valor),
  grupo: l.grupo,
  sub: l.sub,
  nota: l.nota,
  apelido: apelidoDe(l.veiculos),
  km: l.km,
  quantidade: l.quantidade === null ? null : Number(l.quantidade),
  tanqueCheio: l.tanque_cheio,
  itens: l.itens,
  tipoVencimento: l.tipo_vencimento,
  ...(l.acao === 'valor_conta'
    ? { contaId: l.conta_id ?? null, competencia: l.competencia ?? null, alcance: l.alcance ?? null, valorAnterior: l.valor_anterior === null || l.valor_anterior === undefined ? null : Number(l.valor_anterior) }
    : {}),
  expiraEm: l.expira_em,
  decisao: l.decisao === 'confirmado' || l.decisao === 'recusado' ? l.decisao : null,
})

function falha(acao: string, erro: { message: string }): never {
  // Só a ação e a mensagem do banco: nunca o título, o local nem a chave.
  throw new Error(`Falha ao ${acao}: ${erro.message}`)
}

// Quem pede: a chave do Muse (padrão) ou a conexão do Claude (docs/passagem-mcp.md, PR 4). Os pedidos dos dois ficam na mesma tabela,
// separados pela coluna de quem pediu e pela origem; o dono confirma todos na mesma tela.
export type QuemPede = { coluna: 'chave_id' | 'conexao_id'; origem: OrigemDoPedido }
export const PEDE_O_MUSE: QuemPede = { coluna: 'chave_id', origem: 'muse' }
export const PEDE_O_CLAUDE: QuemPede = { coluna: 'conexao_id', origem: 'claude' }

export function criarPedidosRepo(db: SupabaseClient, quem: QuemPede = PEDE_O_MUSE): PedidosRepo {
  return {
    origem: quem.origem,

    async pendentesDaChave(chaveId, agora) {
      const { data, error } = await db.from('muse_pedidos').select(COLUNAS).eq(quem.coluna, chaveId).is('decisao', null).gt('expira_em', agora.toISOString()).order('criado_em').limit(50)
      if (error) falha('ler os pedidos pendentes', error)
      return ((data ?? []) as Linha[]).map(paraPedido)
    },

    async contarDesde(chaveId, desde) {
      const { count, error } = await db.from('muse_pedidos').select('id', { count: 'exact', head: true }).eq(quem.coluna, chaveId).gte('criado_em', desde.toISOString())
      if (error) falha('contar os pedidos', error)
      return count ?? Number.POSITIVE_INFINITY
    },

    async criar(d: NovoPedido) {
      const { data, error } = await db
        .from('muse_pedidos')
        .insert({
          [quem.coluna]: d.chaveId,
          // O pedido do Muse não manda a origem (o banco preenche 'muse'): assim a rota do Muse segue igual mesmo antes da migration da PR 4.
          ...(quem.origem === 'muse' ? {} : { origem: quem.origem }),
          user_id: d.userId,
          casa_id: d.casaId,
          acao: d.acao,
          titulo: d.valorDaConta?.nome ?? d.conta?.nome ?? d.gasto?.descricao ?? d.plano?.titulo ?? d.dados?.titulo ?? (d.veiculo?.acao === 'vencimento' ? d.veiculo.dados.nome : null) ?? null,
          dia: d.conta?.vencimento ?? d.gasto?.data ?? d.plano?.dia ?? d.dados?.dia ?? (d.veiculo ? (d.veiculo.acao === 'vencimento' ? d.veiculo.dados.novaData : d.veiculo.dados.data) : null),
          valor: d.valorDaConta?.valor ?? d.conta?.valor ?? d.gasto?.valor ?? d.plano?.valor ?? (d.veiculo && d.veiculo.acao !== 'km' ? d.veiculo.dados.valor : null) ?? null,
          veiculo_id: d.veiculo?.veiculoId ?? null,
          km: d.veiculo && d.veiculo.acao !== 'vencimento' ? d.veiculo.dados.km : null,
          quantidade: d.veiculo?.acao === 'abastecimento' ? d.veiculo.dados.quantidade : null,
          tanque_cheio: d.veiculo?.acao === 'abastecimento' ? d.veiculo.dados.tanqueCheio : null,
          itens: d.veiculo?.acao === 'servico' ? d.veiculo.dados.itens : null,
          tipo_vencimento: d.veiculo?.acao === 'vencimento' ? d.veiculo.dados.tipo : null,
          grupo: d.conta?.grupo ?? d.gasto?.grupo ?? d.plano?.grupo ?? null,
          sub: d.conta?.sub ?? d.gasto?.sub ?? null,
          nota: d.gasto && d.gasto.nota !== '' ? d.gasto.nota : null,
          hora_inicio: d.plano?.horaInicio ?? d.dados?.horaInicio ?? null,
          hora_fim: d.plano?.horaFim ?? d.dados?.horaFim ?? null,
          local: d.plano?.local ?? d.dados?.local ?? null,
          compromisso_id: d.compromissoId,
          // Só o pedido de novo valor de conta manda estas colunas: os outros pedidos seguem iguais mesmo antes da migration.
          ...(d.valorDaConta ? { conta_id: d.valorDaConta.contaId, competencia: d.valorDaConta.competencia, alcance: d.valorDaConta.alcance, valor_anterior: d.valorDaConta.valorAnterior } : {}),
          expira_em: d.expiraEm,
        })
        .select(COLUNAS)
        .single()
      if (error || !data) falha('criar o pedido', error ?? { message: 'sem retorno' })
      return paraPedido(data as Linha)
    },

    async porId(chaveId, id) {
      const { data, error } = await db.from('muse_pedidos').select(COLUNAS).eq('id', id).eq(quem.coluna, chaveId).maybeSingle()
      if (error) falha('ler o pedido', error)
      return data ? paraPedido(data as Linha) : null
    },

    async compromissosDoMuse(casaId, hoje): Promise<CompromissoDoMuse[]> {
      const { data, error } = await db.from('quadro_compromissos').select('id, titulo, dia, hora_inicio').eq('casa_id', casaId).eq('origem', quem.origem).gte('dia', hoje).order('dia').order('hora_inicio').limit(50)
      if (error) falha('ler os compromissos criados por pedido', error)
      return (data ?? []).map((c) => ({ id: String(c.id), titulo: String(c.titulo), dia: String(c.dia), horaInicio: hhmm((c.hora_inicio as string | null) ?? null) }))
    },

    async compromissoDaCasa(casaId, id) {
      const { data, error } = await db.from('quadro_compromissos').select('origem, titulo').eq('casa_id', casaId).eq('id', id).maybeSingle()
      if (error) falha('ler o compromisso', error)
      return data ? { origem: (data.origem as string | null) ?? null, titulo: (data.titulo as string | null) ?? null } : null
    },

    // Os quatro leitores de veículo usam a chave de serviço presa à casa da chave (nunca a casa do corpo do pedido).
    async veiculosDaCasa(casaId) {
      const veiculos = await listarVeiculos(comFiltroDeEspaco(db, [casaId]))
      return veiculos.map((v) => ({ id: v.id, apelido: v.apelido, combustivel: v.combustivel, arquivado: v.arquivado }))
    },

    async registrosDeKm(casaId, veiculoId) {
      const filtrado = comFiltroDeEspaco(db, [casaId])
      const [km, servicos] = await Promise.all([listarKmDoVeiculo(filtrado, veiculoId), listarKmDosServicos(filtrado, veiculoId)])
      return registrosDeKm(km.leituras, km.abastecimentos, servicos)
    },

    async planosDoVeiculo(casaId, veiculoId) {
      return (await listarPlanos(comFiltroDeEspaco(db, [casaId]), veiculoId)).map((p) => ({ id: p.id, nome: p.nome }))
    },

    async vencimentosDoVeiculo(casaId, veiculoId) {
      const lidos = await listarVencimentosDoVeiculo(comFiltroDeEspaco(db, [casaId]), veiculoId)
      return lidos.vencimentos.map((v) => ({ id: v.id, tipo: v.tipo, nome: v.nome, venceEm: v.venceEm, contaAberta: v.contaId !== null && !lidos.pagamentos.some((p) => p.contaId === v.contaId) }))
    },

    // Leitura com a chave de serviço, presa à casa de quem pede (nunca a casa do corpo do pedido), pelos mesmos leitores da tela de contas.
    async contaDaCasa(casaId, contaId, competencia) {
      const filtrado = comFiltroDeEspaco(db, [casaId])
      const [contas, pago] = await Promise.all([
        listarContasAPagar(filtrado),
        filtrado.from('pagamentos_conta').select('conta_id', { count: 'exact', head: true }).eq('conta_id', contaId).eq('competencia', competencia),
      ])
      if (pago.error) falha('ler o pagamento da conta', pago.error)
      const conta = contas.find((c) => c.id === contaId)
      return conta ? { conta, paga: (pago.count ?? 0) > 0 } : null
    },

    // Leitura com a chave de serviço, presa à casa da chave (nunca a casa do corpo do pedido).
    async categoriasDaCasa(casaId) {
      const c = await carregarCategorias(comFiltroDeEspaco(db, [casaId]))
      return { grupos: [...new Set([...c.grupos, ...GRUPOS])], regras: c.regras }
    },
  }
}
