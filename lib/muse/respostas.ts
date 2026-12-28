// Monta o que o Muse recebe nas rotas de contas a pagar e de agenda. Só regras puras, sem banco.
// Tudo passa pela lista branca (lista-branca.ts); o que sai daqui já está no formato final.

import type { ResumoCaixa } from '@/lib/financas/caixa'
import { atrasadasAntes, ocorrenciasDoMes, rotuloDaSituacao, type ContaAPagar, type OcorrenciaConta, type PagamentoConta, type SituacaoConta } from '@/lib/financas/contas-a-pagar'
import { formatarReais } from '@/lib/financas/formatar'
import { DIAS_DA_SEMANA, ehUrgente, ordenarPorUrgencia, type ItemAtencao } from '@/lib/home/atencao'
import { itensDeAniversarios } from '@/lib/home/fontes'
import type { DataDaFamilia } from '@/lib/familia/datas'
import type { Lembrete } from '@/lib/quadro/lembretes'
import { ocorrenciasEntre, somarDias, type Compromisso, type Convite } from '@/lib/quadro/agenda'
import { soOsMeus } from '@/lib/quadro/para-quem'
import { situacaoDoPedido, type DecisaoDoPedido } from './agenda-pedidos'
import { filtrarAtencao } from './exclusoes'
import { aplicarListaBranca, aplicarListaBrancaEmLista } from './lista-branca'

export const DIAS_PADRAO = 7
export const DIAS_MAXIMOS = 31

export const mesPedidoValido = (m: unknown): m is string => typeof m === 'string' && /^\d{4}-(0[1-9]|1[0-2])$/.test(m)

// "dias" ausente = 7; inteiro de 1 a 31. Qualquer outra coisa (texto, 0, 32, 2.5) = nulo, e a rota responde 400.
export function diasPedidos(valor: string | null): number | null {
  if (valor === null || valor === '') return DIAS_PADRAO
  if (!/^\d{1,2}$/.test(valor)) return null
  const n = Number(valor)
  return n >= 1 && n <= DIAS_MAXIMOS ? n : null
}

const SITUACAO: Record<SituacaoConta, string> = { paga: 'paga', atrasada: 'atrasada', hoje: 'vence-hoje', em_breve: 'vence-em-breve', a_vencer: 'a-vencer', no_cartao: 'no-cartao' }

const paraConta = (o: OcorrenciaConta) => ({
  id: `conta:${o.contaId}:${o.competencia}`,
  nome: o.nome,
  valor: o.pagamento ? o.pagamento.valorReal : o.valorEstimado,
  // O estimado da conta (vale para os meses sem valor próprio). Diferente de `valor` quando o mês foi ajustado ou já foi pago.
  valorDaConta: o.valorDaConta,
  vencimento: o.vencimento,
  situacao: SITUACAO[o.situacao],
})

// As contas do mês pedido e, quando é o mês atual, as de meses anteriores que ficaram sem pagamento.
export function contasParaOMuse(e: { contas: ContaAPagar[]; pagamentos: PagamentoConta[]; mes: string; hoje: string }): Record<string, unknown>[] {
  const doMes = ocorrenciasDoMes(e.contas, e.pagamentos, e.mes, e.hoje)
  const antigas = e.mes === e.hoje.slice(0, 7) ? atrasadasAntes(e.contas, e.pagamentos, e.mes, e.hoje) : []
  return aplicarListaBrancaEmLista('contas-a-pagar', [...antigas, ...doMes].map(paraConta))
}

export type TarefaLida = { id: string; titulo: string; materia: string | null; prazo: string | null; responsavelId: string | null; feita: boolean }
export type CompraLida = { id: string; nome: string; quantidade: string | null; loja: string | null; comprado: boolean }

// Compromisso visível para a pessoa da chave: criou, é para todos ou foi convidada (mesma regra do banco, posso_ver_compromisso).
// Convidados nunca saem: o Muse não recebe nome de ninguém.
const hora = (h: string | null) => (h ? h.slice(0, 5) : null)

export function agendaParaOMuse(e: {
  compromissos: Compromisso[]
  convites: Convite[]
  tarefas: TarefaLida[]
  compras: CompraLida[]
  adultos: ReadonlySet<string>
  userId: string
  hoje: string
  dias: number
  // Compromisso criado "para" outro adulto (docs/passagem-muse-avisos-adultos.md): só a rota de agenda mostra a quem criou.
  // Por padrão fica de fora (atenção e análises seguem o que a tela inicial já faz: só o que é da própria pessoa).
  incluirParaOutros?: boolean
}): Record<string, unknown>[] {
  const ate = somarDias(e.hoje, e.dias)
  const seus = e.incluirParaOutros === true ? e.compromissos : soOsMeus(e.compromissos, e.userId)
  const visiveis = seus.filter((c) => c.criadoPor === e.userId || c.paraTodos || e.convites.some((v) => v.compromissoId === c.id && v.userId === e.userId))
  const compromissos = ocorrenciasEntre(visiveis, e.hoje, ate).map((o) => ({ id: `agenda:${o.compromisso.id}:${o.dia}`, tipo: 'compromisso', titulo: o.compromisso.titulo, dia: o.dia, hora: hora(o.compromisso.horaInicio), detalhe: o.compromisso.local }))
  // Tarefa de filho (dever de casa) é dado de menor: só entram tarefas de adultos. Atrasadas entram; sem prazo, não.
  const tarefas = e.tarefas
    .filter((t) => !t.feita && t.prazo !== null && t.prazo <= ate && t.responsavelId !== null && e.adultos.has(t.responsavelId))
    .map((t) => ({ id: `tarefa:${t.id}`, tipo: 'tarefa', titulo: t.titulo, dia: t.prazo, hora: null, detalhe: t.materia }))
  const compras = e.compras.filter((c) => !c.comprado).map((c) => ({ id: `compra:${c.id}`, tipo: 'compra', titulo: c.nome, dia: null, hora: null, detalhe: [c.quantidade, c.loja].filter(Boolean).join(' · ') || null }))
  const comDia = [...compromissos, ...tarefas].sort((a, b) => String(a.dia).localeCompare(String(b.dia)) || String(a.hora ?? '').localeCompare(String(b.hora ?? '')) || a.titulo.localeCompare(b.titulo, 'pt-BR'))
  return aplicarListaBrancaEmLista('agenda', [...comDia, ...compras])
}

// O mês: entrou, o que saiu da conta (sem a fatura), a fatura que conta neste mês (paga ou em aberto), se já foi paga, o que sobrou
// (= entrou - gastou - faturaDoMes) e a fatura em aberto (0 se já foi paga). Sem investimentos e sem lista de pagamentos.
export function mesParaOMuse(caixa: ResumoCaixa): Record<string, unknown> {
  return aplicarListaBranca('mes', { mes: caixa.mes, entrou: caixa.entrou, gastou: caixa.saiu, faturaDoMes: caixa.fatura, faturaPaga: caixa.faturaPaga, sobrou: caixa.sobrou, faturaEmAberto: caixa.faturaAberta ? caixa.fatura : 0 })
}

// ---- o que pede atenção ----

const proximoMes = (mes: string): string => {
  const [a, m] = mes.split('-').map(Number)
  return m === 12 ? `${a + 1}-01` : `${a}-${String(m + 1).padStart(2, '0')}`
}

// Conta que ainda precisa de atenção: não paga, fora do cartão, vencida ou vencendo até o fim da semana.
function itensDeContas(e: { contas: ContaAPagar[]; pagamentos: PagamentoConta[]; hoje: string }): ItemAtencao[] {
  const fim = somarDias(e.hoje, DIAS_DA_SEMANA)
  const mes = e.hoje.slice(0, 7)
  const ocorrencias: OcorrenciaConta[] = [...atrasadasAntes(e.contas, e.pagamentos, mes, e.hoje), ...ocorrenciasDoMes(e.contas, e.pagamentos, mes, e.hoje), ...ocorrenciasDoMes(e.contas, e.pagamentos, proximoMes(mes), e.hoje)]
  return ocorrencias
    .filter((o) => o.situacao !== 'paga' && o.situacao !== 'no_cartao' && o.vencimento <= fim)
    .map((o) => ({ id: `conta:${o.contaId}:${o.competencia}`, fonte: 'conta' as const, titulo: o.nome, detalhe: `${rotuloDaSituacao(o, e.hoje)} · ${formatarReais(o.valorEstimado)}`, dia: o.vencimento, hora: null, dependeDela: true, agora: false, href: '', icone: 'quadro' as const }))
}

const tipoDaAgenda = (fonte: 'agenda' | 'tarefa' | 'lembrete'): ItemAtencao['fonte'] => fonte

export function atencaoParaOMuse(e: {
  contas: ContaAPagar[]
  pagamentos: PagamentoConta[]
  compromissos: Compromisso[]
  convites: Convite[]
  tarefas: TarefaLida[]
  lembretes: Lembrete[]
  // Só adultos: nome e aniversário. O casamento é dos adultos.
  adultos: { userId: string; nome: string | null; data: DataDaFamilia | null }[]
  casamento: DataDaFamilia | null
  userId: string
  hoje: string
}): Record<string, unknown>[] {
  const adultos = new Set(e.adultos.map((a) => a.userId))
  const fim = somarDias(e.hoje, DIAS_DA_SEMANA)
  const agenda = agendaParaOMuse({ compromissos: e.compromissos, convites: e.convites, tarefas: [], compras: [], adultos, userId: e.userId, hoje: e.hoje, dias: DIAS_DA_SEMANA })
  const deAgenda: ItemAtencao[] = agenda.map((a) => ({ id: String(a.id), fonte: tipoDaAgenda('agenda'), titulo: String(a.titulo), detalhe: a.detalhe ? String(a.detalhe) : 'Compromisso', dia: String(a.dia), hora: (a.hora as string | null) ?? null, dependeDela: false, agora: false, href: '', icone: 'quadro' as const }))
  // Tarefa de adulto, pendente, até o fim da semana (atrasadas entram).
  const deTarefas: ItemAtencao[] = e.tarefas
    .filter((t) => !t.feita && t.prazo !== null && t.prazo <= fim && t.responsavelId !== null && adultos.has(t.responsavelId))
    .map((t) => ({ id: `tarefa:${t.id}`, fonte: 'tarefa' as const, titulo: t.titulo, detalhe: t.materia ?? 'Tarefa', dia: String(t.prazo), hora: null, dependeDela: true, agora: false, href: '', icone: 'quadro' as const }))
  // Lembrete: o da família, ou o pessoal desta pessoa. Pessoal de outro adulto e de filho não saem.
  const deLembretes: ItemAtencao[] = e.lembretes
    .filter((l) => !l.feitoEm && l.dia <= fim && (l.daFamilia || l.responsavelId === e.userId))
    .map((l) => ({ id: `lembrete:${l.id}`, fonte: 'lembrete' as const, titulo: l.titulo, detalhe: l.daFamilia ? 'Lembrete da família' : 'Seu lembrete', dia: l.dia, hora: l.hora, dependeDela: false, agora: false, href: '', icone: 'quadro' as const }))
  const datas = Object.fromEntries(e.adultos.flatMap((a) => (a.data ? [[a.userId, a.data] as const] : [])))
  const deAniversarios = itensDeAniversarios({ membros: e.adultos.map((a) => ({ userId: a.userId, nome: a.nome, papel: 'adulto' as const })), datas, casamento: e.casamento, papel: 'adulto', eu: e.userId, hoje: e.hoje })
  const todos = filtrarAtencao([...itensDeContas(e), ...deAgenda, ...deTarefas, ...deLembretes, ...deAniversarios], adultos)
  return aplicarListaBrancaEmLista('atencao', ordenarPorUrgencia(todos).map((i) => ({ id: i.id, fonte: i.fonte, titulo: i.titulo, detalhe: i.detalhe, dia: i.dia, hora: i.hora, urgente: ehUrgente(i, e.hoje) })))
}

// ---- pedidos de agenda (propor criar e excluir compromisso) ----

export type PedidoDeAgenda = {
  id: string
  acao: 'criar' | 'excluir' | 'conta' | 'gasto' | 'plano' | 'km' | 'abastecimento' | 'servico' | 'vencimento' | 'valor_conta'
  // Em pedido de conta: titulo = nome da conta e dia = vencimento. Em pedido de gasto: titulo = descrição e dia = data do gasto.
  titulo: string | null
  dia: string | null
  horaInicio: string | null
  horaFim: string | null
  local: string | null
  compromissoId: string | null
  // Só nos pedidos de conta e de gasto (grupo e sub podem faltar no gasto).
  valor: number | null
  grupo: string | null
  sub: string | null
  // Só no pedido de gasto.
  nota: string | null
  // Só nos pedidos de veículo (docs/passagem-muse-veiculos-escrita.md): o apelido é o do veículo no Levia (nunca o id, a placa nem o modelo).
  // `dia` é a data do registro (ou a NOVA data do vencimento); `valor` é opcional; em pedido de vencimento "outro", `titulo` é o nome.
  apelido?: string | null
  km?: number | null
  quantidade?: number | null
  tanqueCheio?: boolean | null
  itens?: readonly string[] | null
  tipoVencimento?: string | null
  // Só no pedido de novo valor de conta (só o Claude; docs/passagem-contas-valor-do-mes.md): a conta, o mês (no alcance "mes"), o alcance e o
  // valor que valia na hora do pedido. `titulo` é o nome da conta e `valor` é o novo valor.
  contaId?: string | null
  competencia?: string | null
  alcance?: string | null
  valorAnterior?: number | null
  expiraEm: string
  decisao: DecisaoDoPedido | null
}

// O que o Muse vê do próprio pedido: o que ele mandou e a situação (pendente, confirmado, recusado ou expirado).
export function pedidoParaOMuse(p: PedidoDeAgenda, agora: Date): Record<string, unknown> {
  // Os itens do serviço saem em um texto só (a lista branca só aceita valores simples), separados por "; ".
  return aplicarListaBranca('pedido', { ...p, itens: p.itens == null ? p.itens : p.itens.join('; '), situacao: situacaoDoPedido({ expiraEm: p.expiraEm, decisao: p.decisao }, agora) })
}

export const criadosParaOMuse = (itens: readonly { id: string; titulo: string; dia: string; horaInicio: string | null }[]): Record<string, unknown>[] => aplicarListaBrancaEmLista('criados-pelo-muse', itens)

