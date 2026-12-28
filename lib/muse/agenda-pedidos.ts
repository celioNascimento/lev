// Pedidos do Muse para criar e excluir compromissos (docs/passagem-muse-agenda.md, PR 1). Só regras puras, sem banco e sem rede.
// Princípio: a chave do Muse NUNCA escreve no Quadro. Ela só deixa um pedido pendente; quem cria ou apaga o compromisso é o dono da chave,
// no app, com a sessão dele (senha + código) e as funções que já existem. Na dúvida, a regra recusa (falha fechada).

import { MAX_LOCAL, MAX_TITULO, validarNovoCompromisso, type NovoCompromisso } from '@/lib/quadro/agenda'
import { INVISIVEIS } from './chave'
import type { PedidoDeConta } from './conta-pedidos'
import type { PedidoDeValorDaConta } from './conta-valor-pedidos'
import type { PedidoDeGasto } from './gasto-pedidos'
import type { PedidoDePlano } from './plano-pedidos'
import type { PedidoDeAbastecimento, PedidoDeKm, PedidoDeServico, PedidoDeVencimento } from './veiculo-pedidos'

// ---- escopo da chave ----

export type EscopoDaChave = 'leitura' | 'agenda'
export const ESCOPOS: readonly EscopoDaChave[] = ['leitura', 'agenda']
export const ESCOPO_PADRAO: EscopoDaChave = 'leitura'

// Valor ausente, desconhecido ou de outro tipo vira "leitura": a chave nunca ganha poder por engano.
export const escopoDaChave = (v: unknown): EscopoDaChave => (v === 'agenda' ? 'agenda' : 'leitura')
export const podeProporAgenda = (escopo: unknown): boolean => escopo === 'agenda'

// ---- limites ----

export const VALIDADE_PEDIDO_HORAS = 24
export const LIMITE_PENDENTES = 5
export const LIMITE_PEDIDOS_POR_HORA = 10
// Pedido decidido ou expirado fica no histórico por este tempo e depois é apagado (limpeza automática, PR de LGPD).
export const RETENCAO_PEDIDO_DIAS = 30

export const ERRO_PEDIDO_PENDENTES = `Já existem ${LIMITE_PENDENTES} pedidos aguardando confirmação. Peça ao Célio para confirmar ou recusar antes de mandar outro.`
export const ERRO_PEDIDO_POR_HORA = `Limite de ${LIMITE_PEDIDOS_POR_HORA} pedidos por hora atingido. Tente de novo mais tarde.`

export const expiracaoDoPedido = (agora: Date): Date => new Date(agora.getTime() + VALIDADE_PEDIDO_HORAS * 60 * 60 * 1000)

// `pendentes` = pedidos ainda válidos desta chave; `naUltimaHora` = pedidos de escrita criados por ela na última hora (de qualquer situação).
export function podeCriarPedido(e: { pendentes: number; naUltimaHora: number }): { ok: true } | { ok: false; erro: string } {
  if (!Number.isFinite(e.pendentes) || !Number.isFinite(e.naUltimaHora)) return { ok: false, erro: ERRO_PEDIDO_POR_HORA }
  if (e.pendentes >= LIMITE_PENDENTES) return { ok: false, erro: ERRO_PEDIDO_PENDENTES }
  if (e.naUltimaHora >= LIMITE_PEDIDOS_POR_HORA) return { ok: false, erro: ERRO_PEDIDO_POR_HORA }
  return { ok: true }
}

// ---- o pedido de criar ----

// O que o Muse pode definir: só estes campos. Repetição, "só adultos" e convidados ficam de fora desta etapa.
export const CAMPOS_DO_PEDIDO = ['titulo', 'dia', 'horaInicio', 'horaFim', 'local'] as const
export const ERRO_CAMPOS = 'Só título, dia, horaInicio, horaFim e local são aceitos.'
export const ERRO_DIA_PASSADO = 'O dia do compromisso já passou.'
export const ERRO_PEDIDO_INVALIDO = 'Pedido inválido.'

export type PedidoDeCriar = Pick<NovoCompromisso, 'titulo' | 'dia' | 'horaInicio' | 'horaFim' | 'local'>

const semInvisiveis = (v: unknown): unknown => (typeof v === 'string' ? v.replace(INVISIVEIS, ' ') : v)
const ehObjeto = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v)

// `hoje` é AAAA-MM-DD no fuso da família. O dia de hoje ainda vale; dia passado é recusado.
export function validarPedidoDeCriar(corpo: unknown, hoje: string): { ok: true; valor: PedidoDeCriar } | { ok: false; erro: string } {
  if (!ehObjeto(corpo)) return { ok: false, erro: ERRO_PEDIDO_INVALIDO }
  if (Object.keys(corpo).some((k) => !(CAMPOS_DO_PEDIDO as readonly string[]).includes(k))) return { ok: false, erro: ERRO_CAMPOS }
  const v = validarNovoCompromisso({
    titulo: semInvisiveis(corpo.titulo),
    dia: corpo.dia,
    horaInicio: corpo.horaInicio,
    horaFim: corpo.horaFim,
    local: semInvisiveis(corpo.local),
  })
  if (!v.ok) return v
  if (v.valor.dia < hoje) return { ok: false, erro: ERRO_DIA_PASSADO }
  const { titulo, dia, horaInicio, horaFim, local } = v.valor
  return { ok: true, valor: { titulo, dia, horaInicio, horaFim, local } }
}

// O compromisso que o app cria ao confirmar: família toda, sem repetição, sem "só adultos". O criador também responde (regra do Quadro).
export const compromissoDoPedido = (p: PedidoDeCriar): NovoCompromisso => ({ ...p, repete: 'nao', repeteAte: null, soAdultos: false, paraTodos: true })

export { MAX_LOCAL, MAX_TITULO }

// ---- o pedido de excluir ----

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

export function validarPedidoDeExcluir(corpo: unknown): { ok: true; compromissoId: string } | { ok: false; erro: string } {
  if (!ehObjeto(corpo)) return { ok: false, erro: ERRO_PEDIDO_INVALIDO }
  if (Object.keys(corpo).some((k) => k !== 'compromissoId')) return { ok: false, erro: ERRO_PEDIDO_INVALIDO }
  const id = corpo.compromissoId
  return typeof id === 'string' && UUID.test(id) ? { ok: true, compromissoId: id.toLowerCase() } : { ok: false, erro: ERRO_PEDIDO_INVALIDO }
}

// Só compromisso criado pelo Muse pode ser excluído por ele (marca `origem = 'muse'`). Os criados no app nunca.
export const podeExcluirPeloMuse = (c: { origem: string | null | undefined }): boolean => c.origem === 'muse'

// Mesma regra para quem pede (Muse ou Claude, docs/passagem-mcp.md, PR 4): cada um só exclui o que entrou por pedido dele.
export type OrigemDoPedido = 'muse' | 'claude'
export const podeExcluirPelaOrigem = (c: { origem: string | null | undefined }, origem: OrigemDoPedido): boolean => c.origem === origem

// ---- situação e decisão ----

export type DecisaoDoPedido = 'confirmado' | 'recusado'
export type SituacaoDoPedido = 'pendente' | 'confirmado' | 'recusado' | 'expirado'
export type PedidoGuardado = { expiraEm: string; decisao: DecisaoDoPedido | null }

// Data ilegível conta como expirada: na dúvida, o pedido não pode ser confirmado.
export function situacaoDoPedido(p: PedidoGuardado, agora: Date): SituacaoDoPedido {
  if (p.decisao === 'confirmado' || p.decisao === 'recusado') return p.decisao
  // Qualquer outro valor de decisão (que não seja "ainda sem decisão") é dado estranho: nunca fica pendente.
  if (p.decisao !== null) return 'expirado'
  const expira = new Date(p.expiraEm).getTime()
  return Number.isNaN(expira) || expira <= agora.getTime() ? 'expirado' : 'pendente'
}

// Só o dono da chave decide, como adulto, com segundo fator, e só enquanto o pedido está pendente.
export function podeDecidirPedido(e: {
  pedido: PedidoGuardado & { userId: string }
  userId: string | null
  papel: 'adulto' | 'filho' | 'quadro' | null
  nivel: 'aal1' | 'aal2' | null
  agora: Date
}): boolean {
  return e.userId !== null && e.pedido.userId === e.userId && e.papel === 'adulto' && e.nivel === 'aal2' && situacaoDoPedido(e.pedido, e.agora) === 'pendente'
}

// ---- repetição do mesmo pedido ----

export type PedidoComConteudo =
  | { acao: 'criar'; dados: PedidoDeCriar }
  | { acao: 'excluir'; compromissoId: string }
  | { acao: 'conta'; dados: PedidoDeConta }
  | { acao: 'gasto'; dados: PedidoDeGasto }
  | { acao: 'plano'; dados: PedidoDePlano }
  | { acao: 'km'; dados: PedidoDeKm }
  | { acao: 'abastecimento'; dados: PedidoDeAbastecimento }
  | { acao: 'servico'; dados: PedidoDeServico }
  | { acao: 'vencimento'; dados: PedidoDeVencimento }
  | { acao: 'valor_conta'; dados: PedidoDeValorDaConta }

const semAcento = (t: string): string => t.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase().trim()

const chave = (p: PedidoComConteudo): string => {
  if (p.acao === 'excluir') return `excluir|${p.compromissoId.toLowerCase()}`
  // O mesmo valor para a mesma conta, mês e alcance é o mesmo pedido (o valor anterior e o nome não entram: são o retrato da conta).
  if (p.acao === 'valor_conta') return `valor_conta|${[p.dados.contaId.toLowerCase(), p.dados.competencia ?? '', p.dados.alcance, p.dados.valor.toFixed(2)].join('\u0001')}`
  if (p.acao === 'conta') return `conta|${[p.dados.nome, p.dados.valor.toFixed(2), p.dados.vencimento, p.dados.grupo, p.dados.sub ?? ''].join('\u0001').toLowerCase()}`
  if (p.acao === 'gasto') return `gasto|${[p.dados.descricao, p.dados.valor.toFixed(2), p.dados.data, p.dados.grupo ?? '', p.dados.sub ?? '', p.dados.nota].join('\u0001').toLowerCase()}`
  if (p.acao === 'plano') return `plano|${[p.dados.titulo, p.dados.dia, p.dados.horaInicio ?? '', p.dados.horaFim ?? '', p.dados.local ?? '', p.dados.valor.toFixed(2), p.dados.grupo].join('\u0001').toLowerCase()}`
  if (p.acao === 'km') return `km|${[semAcento(p.dados.apelido), p.dados.km, p.dados.data].join('\u0001')}`
  if (p.acao === 'abastecimento') return `abastecimento|${[semAcento(p.dados.apelido), p.dados.data, p.dados.quantidade.toFixed(2), p.dados.km, p.dados.tanqueCheio, p.dados.valor === null ? '' : p.dados.valor.toFixed(2)].join('\u0001')}`
  if (p.acao === 'servico') return `servico|${[semAcento(p.dados.apelido), p.dados.data, p.dados.km, p.dados.valor === null ? '' : p.dados.valor.toFixed(2), ...[...p.dados.itens].map(semAcento).sort()].join('\u0001')}`
  if (p.acao === 'vencimento') return `vencimento|${[semAcento(p.dados.apelido), p.dados.tipo, semAcento(p.dados.nome ?? ''), p.dados.novaData, p.dados.valor === null ? '' : p.dados.valor.toFixed(2)].join('\u0001')}`
  return `criar|${[p.dados.titulo, p.dados.dia, p.dados.horaInicio ?? '', p.dados.horaFim ?? '', p.dados.local ?? ''].join('\u0001').toLowerCase()}`
}

// O Muse pode repetir um pedido por engano ou falha de rede: se já existe um igual pendente, devolve-se o existente em vez de criar outro.
export function acharPedidoIgual<T extends PedidoComConteudo>(pendentes: readonly T[], novo: PedidoComConteudo): T | undefined {
  const k = chave(novo)
  return pendentes.find((p) => chave(p) === k)
}
