import type { NovoCompromisso } from './agenda'

// Regras puras dos pedidos de permissão: validar o pedido do filho e decidir, a partir de quem viu e quem respondeu,
// se o pedido segue aberto, foi aprovado, negado ou precisa de conversa entre os adultos.

export type Situacao = 'aberto' | 'aprovado' | 'negado' | 'conversar'
export type Decisao = 'pode' | 'nao_pode'

export const DECISOES: readonly { id: Decisao; rotulo: string }[] = [
  { id: 'pode', rotulo: 'Pode' },
  { id: 'nao_pode', rotulo: 'Não pode' },
]

export const MAX_TITULO_PEDIDO = 80
export const MAX_LOCAL_PEDIDO = 80
export const MAX_RECADO_PEDIDO = 140
// Quantos pedidos sem resposta um filho pode ter ao mesmo tempo (evita encher a tela dos adultos).
export const MAX_PEDIDOS_ABERTOS = 10

// 'novo' é o pedido de sempre (um compromisso novo). 'mudar' e 'cancelar' pedem a alteração de um compromisso que já existe
// (docs/passagem-compromissos-dos-filhos.md): aprovar NÃO altera o compromisso, os adultos editam ou apagam como hoje.
export type TipoDePedido = 'novo' | 'mudar' | 'cancelar'

export const TIPOS_DE_ALTERACAO: readonly { id: Exclude<TipoDePedido, 'novo'>; rotulo: string }[] = [
  { id: 'mudar', rotulo: 'Mudar dia ou hora' },
  { id: 'cancelar', rotulo: 'Cancelar' },
]

export type Pedido = {
  id: string
  filhoId: string
  titulo: string
  dia: string
  horaInicio: string | null
  local: string | null
  recado: string | null
  situacao: Situacao
  recadoResposta: string | null
  compromissoId: string | null
  criadaEm: string
  // Ausentes = pedido de sempre ('novo'). `alvoId` vira nulo se o compromisso for apagado; `alvoTitulo` guarda como ele se chamava.
  tipo?: TipoDePedido
  alvoId?: string | null
  alvoTitulo?: string | null
}

export type RespostaDeAdulto = { userId: string; decisao: Decisao; recado: string | null }

type Validacao<T> = { ok: true; valor: T } | { ok: false; erro: string }

const DIA = /^\d{4}-\d{2}-\d{2}$/
const HORA = /^([01]\d|2[0-3]):[0-5]\d$/
const limpar = (v: unknown) => (typeof v === 'string' ? v.trim().replace(/\s+/g, ' ') : '')

function diaExiste(d: string): boolean {
  if (!DIA.test(d)) return false
  const t = new Date(`${d}T12:00:00Z`)
  return !Number.isNaN(t.getTime()) && t.toISOString().slice(0, 10) === d
}

export type NovoPedido = { titulo: string; dia: string; horaInicio: string | null; local: string | null; recado: string | null }

// `hoje` entra de fora (AAAA-MM-DD) para a regra continuar pura: pedir para um dia que já passou não faz sentido.
export function validarNovoPedido(e: { titulo: unknown; dia: unknown; horaInicio?: unknown; local?: unknown; recado?: unknown }, hoje: string): Validacao<NovoPedido> {
  const titulo = limpar(e.titulo)
  if (!titulo) return { ok: false, erro: 'Escreva o que você quer pedir.' }
  if (titulo.length > MAX_TITULO_PEDIDO) return { ok: false, erro: `O pedido pode ter até ${MAX_TITULO_PEDIDO} letras.` }
  const dia = typeof e.dia === 'string' ? e.dia : ''
  if (!diaExiste(dia)) return { ok: false, erro: 'Escolha o dia.' }
  if (dia < hoje) return { ok: false, erro: 'Esse dia já passou.' }
  const hora = limpar(e.horaInicio) || null
  if (hora && !HORA.test(hora)) return { ok: false, erro: 'A hora não é válida.' }
  const local = limpar(e.local)
  if (local.length > MAX_LOCAL_PEDIDO) return { ok: false, erro: `O local pode ter até ${MAX_LOCAL_PEDIDO} letras.` }
  const recado = limpar(e.recado)
  if (recado.length > MAX_RECADO_PEDIDO) return { ok: false, erro: `O recado pode ter até ${MAX_RECADO_PEDIDO} letras.` }
  return { ok: true, valor: { titulo, dia, horaInicio: hora, local: local || null, recado: recado || null } }
}

// ---- pedido de alteração (filho liberado, compromisso dele) ----

export const ERRO_ALVO = 'Compromisso não encontrado.'

// O compromisso a que o pedido se refere: só o que é do filho e o que ele pode ver (os pais liberaram) entra.
export type AlvoDoPedido = { id: string; titulo: string; dia: string; filhos: readonly string[] }
export type NovaAlteracao = NovoPedido & { tipo: Exclude<TipoDePedido, 'novo'>; alvoId: string; alvoTitulo: string }

// Mudar pede o novo dia (e, se quiser, hora e local); cancelar só precisa do dia da ocorrência (o que o filho viu; sem ele vale o dia do compromisso).
// Compromisso que não é do filho, ou que os pais não liberaram, responde igual a "não existe": o filho não descobre que ele existe.
export function validarPedidoDeAlteracao(
  e: { tipo: unknown; dia?: unknown; horaInicio?: unknown; local?: unknown; recado?: unknown },
  alvo: AlvoDoPedido | null,
  filhoId: string,
  liberado: boolean,
  hoje: string,
): Validacao<NovaAlteracao> {
  const tipo = TIPOS_DE_ALTERACAO.find((t) => t.id === e.tipo)?.id
  if (!tipo) return { ok: false, erro: 'Escolha se quer mudar ou cancelar.' }
  if (!alvo || !liberado || !alvo.filhos.includes(filhoId)) return { ok: false, erro: ERRO_ALVO }
  const recado = limpar(e.recado)
  if (recado.length > MAX_RECADO_PEDIDO) return { ok: false, erro: `O recado pode ter até ${MAX_RECADO_PEDIDO} letras.` }
  const pedido = { titulo: alvo.titulo, tipo, alvoId: alvo.id, alvoTitulo: alvo.titulo, recado: recado || null }
  if (tipo === 'cancelar') {
    const informado = typeof e.dia === 'string' && diaExiste(e.dia) ? e.dia : ''
    const dia = informado || alvo.dia
    if (dia < hoje) return { ok: false, erro: 'Esse dia já passou.' }
    return { ok: true, valor: { ...pedido, dia, horaInicio: null, local: null } }
  }
  const dia = typeof e.dia === 'string' ? e.dia : ''
  if (!diaExiste(dia)) return { ok: false, erro: 'Escolha o novo dia.' }
  if (dia < hoje) return { ok: false, erro: 'Esse dia já passou.' }
  const hora = limpar(e.horaInicio) || null
  if (hora && !HORA.test(hora)) return { ok: false, erro: 'A hora não é válida.' }
  const local = limpar(e.local)
  if (local.length > MAX_LOCAL_PEDIDO) return { ok: false, erro: `O local pode ter até ${MAX_LOCAL_PEDIDO} letras.` }
  return { ok: true, valor: { ...pedido, dia, horaInicio: hora, local: local || null } }
}

// Só o pedido 'novo' vira compromisso quando aprovado; a alteração fica por conta dos adultos.
export const criaCompromisso = (p: { tipo?: TipoDePedido }): boolean => (p.tipo ?? 'novo') === 'novo'

// Como o pedido aparece nas listas: o de sempre pelo título; a alteração diz o que o filho quer ("Mudar: Dentista").
export function tituloDoPedido(p: Pick<Pedido, 'titulo' | 'tipo' | 'alvoTitulo'>): string {
  const nome = p.alvoTitulo || p.titulo
  if (p.tipo === 'mudar') return `Mudar: ${nome}`
  if (p.tipo === 'cancelar') return `Cancelar: ${nome}`
  return p.titulo
}

export function validarRespostaDoAdulto(e: { decisao: unknown; recado?: unknown }): Validacao<{ decisao: Decisao; recado: string | null }> {
  const decisao = DECISOES.find((d) => d.id === e.decisao)?.id
  if (!decisao) return { ok: false, erro: 'Escolha Pode ou Não pode.' }
  const recado = limpar(e.recado)
  if (recado.length > MAX_RECADO_PEDIDO) return { ok: false, erro: `O recado pode ter até ${MAX_RECADO_PEDIDO} letras.` }
  return { ok: true, valor: { decisao, recado: recado || null } }
}

export type Estado = { situacao: Situacao; faltamVer: string[] }

// A regra do Célio: o "Pode" (ou o "Não pode") só vale depois que TODOS os adultos viram o pedido.
//  - falta algum adulto ver, ou ninguém respondeu: segue aberto (o filho não vê nada);
//  - todos viram e todas as respostas são iguais: aprovado (pode) ou negado (não pode); uma resposta basta;
//  - todos viram, e há "pode" e "não pode": os adultos precisam conversar (os dois podem mudar a resposta).
// Resposta de quem não é adulto da casa, ou de quem não viu, não conta.
export function decidirPedido(adultos: string[], vistos: string[], respostas: RespostaDeAdulto[]): Estado {
  const viram = new Set(vistos)
  const faltamVer = adultos.filter((a) => !viram.has(a))
  if (adultos.length === 0 || faltamVer.length > 0) return { situacao: 'aberto', faltamVer }
  const validas = respostas.filter((r) => adultos.includes(r.userId) && viram.has(r.userId))
  if (validas.length === 0) return { situacao: 'aberto', faltamVer }
  const temPode = validas.some((r) => r.decisao === 'pode')
  const temNao = validas.some((r) => r.decisao === 'nao_pode')
  if (temPode && temNao) return { situacao: 'conversar', faltamVer }
  return { situacao: temPode ? 'aprovado' : 'negado', faltamVer }
}

// O recado que o filho lê junto com a decisão: o da resposta mais recente que tem recado.
export function recadoParaOFilho(respostas: RespostaDeAdulto[]): string | null {
  for (let i = respostas.length - 1; i >= 0; i--) if (respostas[i].recado) return respostas[i].recado
  return null
}

// O pedido aprovado vira compromisso: só o filho e os outros adultos são convidados (não é da casa toda).
export function compromissoDoPedido(p: Pick<Pedido, 'titulo' | 'dia' | 'horaInicio' | 'local'>): NovoCompromisso {
  return { titulo: p.titulo, dia: p.dia, horaInicio: p.horaInicio, horaFim: null, local: p.local, repete: 'nao', repeteAte: null, soAdultos: false, paraTodos: false }
}

export const ROTULO_SITUACAO: Record<Situacao, string> = {
  aberto: 'Aguardando seus pais',
  aprovado: 'Pode!',
  negado: 'Não pode',
  conversar: 'Seus pais vão conversar sobre o pedido',
}

export const abertoOuConversa = (s: Situacao) => s === 'aberto' || s === 'conversar'
