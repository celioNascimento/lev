// Monta o que o Muse recebe nas rotas de contas a pagar e de agenda. Só regras puras, sem banco.
// Tudo passa pela lista branca (lista-branca.ts); o que sai daqui já está no formato final.

import { atrasadasAntes, ocorrenciasDoMes, type ContaAPagar, type OcorrenciaConta, type PagamentoConta, type SituacaoConta } from '@/lib/financas/contas-a-pagar'
import { ocorrenciasEntre, somarDias, type Compromisso, type Convite } from '@/lib/quadro/agenda'
import { aplicarListaBrancaEmLista } from './lista-branca'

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
}): Record<string, unknown>[] {
  const ate = somarDias(e.hoje, e.dias)
  const visiveis = e.compromissos.filter((c) => c.criadoPor === e.userId || c.paraTodos || e.convites.some((v) => v.compromissoId === c.id && v.userId === e.userId))
  const compromissos = ocorrenciasEntre(visiveis, e.hoje, ate).map((o) => ({ id: `agenda:${o.compromisso.id}:${o.dia}`, tipo: 'compromisso', titulo: o.compromisso.titulo, dia: o.dia, hora: hora(o.compromisso.horaInicio), detalhe: o.compromisso.local }))
  // Tarefa de filho (dever de casa) é dado de menor: só entram tarefas de adultos. Atrasadas entram; sem prazo, não.
  const tarefas = e.tarefas
    .filter((t) => !t.feita && t.prazo !== null && t.prazo <= ate && t.responsavelId !== null && e.adultos.has(t.responsavelId))
    .map((t) => ({ id: `tarefa:${t.id}`, tipo: 'tarefa', titulo: t.titulo, dia: t.prazo, hora: null, detalhe: t.materia }))
  const compras = e.compras.filter((c) => !c.comprado).map((c) => ({ id: `compra:${c.id}`, tipo: 'compra', titulo: c.nome, dia: null, hora: null, detalhe: [c.quantidade, c.loja].filter(Boolean).join(' · ') || null }))
  const comDia = [...compromissos, ...tarefas].sort((a, b) => String(a.dia).localeCompare(String(b.dia)) || String(a.hora ?? '').localeCompare(String(b.hora ?? '')) || a.titulo.localeCompare(b.titulo, 'pt-BR'))
  return aplicarListaBrancaEmLista('agenda', [...comDia, ...compras])
}
