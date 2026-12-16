// Avisos entre adultos pelo Muse de cada um (docs/passagem-muse-avisos-adultos.md, PR 1). Só regras puras, sem banco e sem rede.
// Princípio: o Levia NÃO chama o Muse. Guarda um aviso pendente endereçado a cada adulto envolvido; o Muse de cada pessoa
// consulta só os avisos dela, com a chave dela, e marca como entregue. Na dúvida, a regra recusa (falha fechada).

import { mudouDiaOuHora, nomeDoMembro, type Compromisso, type Membro } from '@/lib/quadro/agenda'

export const TIPOS_DO_AVISO = ['criado', 'alterado', 'cancelado'] as const
export type TipoDoAviso = (typeof TIPOS_DO_AVISO)[number]

// ---- prazos e limites ----

export const VALIDADE_AVISO_DIAS = 7
// Entregue ou expirado fica no banco por este tempo e depois é apagado (mesmo padrão de `muse_pedidos`).
export const RETENCAO_AVISO_DIAS = 7
export const LIMITE_AVISOS_POR_CONSULTA = 20

const DIA_EM_MS = 24 * 60 * 60 * 1000
const somarDias = (d: Date, n: number): Date => new Date(d.getTime() + n * DIA_EM_MS)

export const expiracaoDoAviso = (agora: Date): Date => somarDias(agora, VALIDADE_AVISO_DIAS)

// ---- modelo ----

// O mínimo guardado só no `cancelado` (o compromisso já foi apagado): título, dia e hora de início. Nunca o local.
export type MinimoDoCancelado = { titulo: string; dia: string; horaInicio: string | null }

export type AvisoGravado = {
  id: string
  userId: string
  // Nulo depois que o compromisso é apagado (FK `on delete set null`).
  compromissoId: string | null
  tipo: TipoDoAviso
  versao: number
  criadoEm: Date
  expiraEm: Date
  entregueEm: Date | null
  // Só no `cancelado`.
  titulo: string | null
  dia: string | null
  horaInicio: string | null
}

export type NovoAviso = {
  userId: string
  compromissoId: string
  tipo: TipoDoAviso
  versao: number
  expiraEm: Date
  // Só no `cancelado`; `criado` e `alterado` não guardam texto (o Muse lê o compromisso na hora).
  minimo: MinimoDoCancelado | null
}

export type PlanoDeAvisos = { criar: NovoAviso[]; apagar: string[] }

// ---- quem recebe ----

// Adultos convidados, menos quem criou. Filho, tablet, papel desconhecido e quem não é da casa nunca entram (nem como convidado).
export function destinatariosDoAviso(e: { membros: readonly Membro[]; convidados: readonly string[]; criador: string | null }): string[] {
  const adultos = new Set(e.membros.filter((m) => m.papel === 'adulto').map((m) => m.userId))
  return [...new Set(e.convidados)].filter((u) => adultos.has(u) && u !== e.criador)
}

// ---- o que mudou ----

// Dia, hora ou local mudaram? Então avisa. Mudar só o título (ou a repetição) não avisa.
export function mudouParaAviso(
  antes: Pick<Compromisso, 'dia' | 'horaInicio' | 'horaFim' | 'local'>,
  depois: Pick<Compromisso, 'dia' | 'horaInicio' | 'horaFim' | 'local'>,
): boolean {
  return mudouDiaOuHora(antes, depois) || (antes.local ?? null) !== (depois.local ?? null)
}

// ---- estado do aviso ----

export type EstadoDoAviso = 'pendente' | 'entregue' | 'expirado'

export function estadoDoAviso(a: Pick<AvisoGravado, 'entregueEm' | 'expiraEm'>, agora: Date): EstadoDoAviso {
  if (a.entregueEm) return 'entregue'
  return a.expiraEm.getTime() > agora.getTime() ? 'pendente' : 'expirado'
}

// Entregue ou expirado há mais de RETENCAO_AVISO_DIAS: pode apagar.
export function deveApagarAviso(a: Pick<AvisoGravado, 'entregueEm' | 'expiraEm'>, agora: Date): boolean {
  const base = a.entregueEm ?? a.expiraEm
  return agora.getTime() >= somarDias(base, RETENCAO_AVISO_DIAS).getTime()
}

// ---- planos (o que gravar e o que apagar) ----

const doUsuario = (existentes: readonly AvisoGravado[], userId: string) => existentes.filter((a) => a.userId === userId)

// `unique (user_id, compromisso_id, versao)`: a versão nova é sempre a maior que a pessoa já tem, mais um.
export function proximaVersao(existentes: readonly AvisoGravado[], userId: string): number {
  return doUsuario(existentes, userId).reduce((max, a) => Math.max(max, a.versao), 0) + 1
}

// A pessoa já tem um `criado` ou `alterado` esperando (não entregue e dentro da validade)?
function temAvisoPendente(existentes: readonly AvisoGravado[], userId: string, agora: Date): boolean {
  return doUsuario(existentes, userId).some((a) => a.tipo !== 'cancelado' && estadoDoAviso(a, agora) === 'pendente')
}

// A pessoa SOUBE do compromisso? O último aviso entregue a ela foi `criado` ou `alterado` (um `cancelado` entregue encerra o assunto).
function sabeDoCompromisso(existentes: readonly AvisoGravado[], userId: string): boolean {
  const entregues = doUsuario(existentes, userId).filter((a) => a.entregueEm)
  const ultimo = entregues.reduce<AvisoGravado | null>((m, a) => (m === null || a.versao > m.versao ? a : m), null)
  return ultimo !== null && ultimo.tipo !== 'cancelado'
}

const novo = (userId: string, compromissoId: string, tipo: TipoDoAviso, existentes: readonly AvisoGravado[], agora: Date, minimo: MinimoDoCancelado | null = null): NovoAviso => ({
  userId,
  compromissoId,
  tipo,
  versao: proximaVersao(existentes, userId),
  expiraEm: expiracaoDoAviso(agora),
  minimo,
})

// Criação: um `criado` (versão 1) para cada destinatário. Quem não é destinatário (criador, filho, tablet) não recebe nada.
export function planejarCriacao(e: { compromissoId: string; destinatarios: readonly string[]; agora: Date }): PlanoDeAvisos {
  return { criar: [...new Set(e.destinatarios)].map((u) => novo(u, e.compromissoId, 'criado', [], e.agora)), apagar: [] }
}

// Tira a pessoa do assunto: apaga o que ainda esperava por ela e, só se ela chegou a saber do compromisso, grava o `cancelado`.
function retirar(userId: string, compromissoId: string, minimo: MinimoDoCancelado, existentes: readonly AvisoGravado[], agora: Date): PlanoDeAvisos {
  const dela = doUsuario(existentes, userId)
  const apagar = dela.filter((a) => a.tipo !== 'cancelado' && estadoDoAviso(a, agora) === 'pendente').map((a) => a.id)
  const jaTemCancelado = dela.some((a) => a.tipo === 'cancelado' && estadoDoAviso(a, agora) === 'pendente')
  if (jaTemCancelado || !sabeDoCompromisso(existentes, userId)) return { criar: [], apagar }
  return { criar: [novo(userId, compromissoId, 'cancelado', existentes, agora, minimo)], apagar }
}

const juntar = (planos: PlanoDeAvisos[]): PlanoDeAvisos => ({ criar: planos.flatMap((p) => p.criar), apagar: planos.flatMap((p) => p.apagar) })

// Edição. `antes` e `depois` são os destinatários adultos antes e depois (já sem o criador).
// - quem entrou recebe `criado`;
// - quem continua recebe `alterado` se dia, hora ou local mudaram, mas só se não houver aviso pendente (o pendente já lê o compromisso atual);
// - quem saiu perde o que esperava e, se já sabia do compromisso, recebe `cancelado`.
export function planejarEdicao(e: {
  compromissoId: string
  antes: readonly string[]
  depois: readonly string[]
  mudou: boolean
  minimo: MinimoDoCancelado
  existentes: readonly AvisoGravado[]
  agora: Date
}): PlanoDeAvisos {
  const antes = new Set(e.antes)
  const depois = new Set(e.depois)
  const planos: PlanoDeAvisos[] = []
  for (const u of depois) {
    if (!antes.has(u)) planos.push({ criar: [novo(u, e.compromissoId, 'criado', e.existentes, e.agora)], apagar: [] })
    else if (e.mudou && !temAvisoPendente(e.existentes, u, e.agora)) planos.push({ criar: [novo(u, e.compromissoId, 'alterado', e.existentes, e.agora)], apagar: [] })
  }
  for (const u of antes) if (!depois.has(u)) planos.push(retirar(u, e.compromissoId, e.minimo, e.existentes, e.agora))
  return juntar(planos)
}

// Cancelamento (compromisso apagado). Vale para quem já tem algum aviso deste compromisso; quem nunca soube não recebe cancelamento.
// Precisa rodar ANTES de apagar o compromisso (depois disso `compromissoId` vira nulo nas linhas).
export function planejarCancelamento(e: { compromissoId: string; minimo: MinimoDoCancelado; existentes: readonly AvisoGravado[]; agora: Date }): PlanoDeAvisos {
  const pessoas = [...new Set(e.existentes.map((a) => a.userId))]
  return juntar(pessoas.map((u) => retirar(u, e.compromissoId, e.minimo, e.existentes, e.agora)))
}

// ---- o que o Muse consulta ----

// O aviso pode ser mostrado? `criado` e `alterado` precisam do compromisso (sem ele, nada a ler); `cancelado` precisa do mínimo.
function entregavel(a: AvisoGravado): boolean {
  return a.tipo === 'cancelado' ? Boolean(a.titulo && a.dia) : a.compromissoId !== null
}

// Só os pendentes da pessoa dona da chave (o `userId` vem da chave, nunca do corpo do pedido), os mais antigos primeiro, no máximo 20.
export function pendentesDoMuse(avisos: readonly AvisoGravado[], userId: string, agora: Date): AvisoGravado[] {
  if (!userId) return []
  return avisos
    .filter((a) => a.userId === userId && estadoDoAviso(a, agora) === 'pendente' && entregavel(a))
    .sort((a, b) => a.criadoEm.getTime() - b.criadoEm.getTime() || a.versao - b.versao)
    .slice(0, LIMITE_AVISOS_POR_CONSULTA)
}

// Lista branca do aviso: nenhum id de login, de casa ou de compromisso; só o `id` do próprio aviso e o nome de exibição de quem criou.
export const CAMPOS_DO_AVISO = ['id', 'tipo', 'versao', 'titulo', 'dia', 'horaInicio', 'horaFim', 'local', 'criadoPor'] as const

export type CompromissoDoAviso = Pick<Compromisso, 'titulo' | 'dia' | 'horaInicio' | 'horaFim' | 'local' | 'criadoPor'>
export type AvisoParaOMuse = Record<(typeof CAMPOS_DO_AVISO)[number], string | number | null>

// Monta o que sai para o Muse. `membros` serve só para achar o nome de quem criou. Nulo = não mostrar (falha fechada).
export function montarAvisoParaOMuse(a: AvisoGravado, compromisso: CompromissoDoAviso | null, membros: readonly Membro[]): AvisoParaOMuse | null {
  let bruto: Record<string, unknown>
  if (a.tipo === 'cancelado') {
    // Compromisso já apagado: só o mínimo guardado, sem local e sem quem criou.
    if (!a.titulo || !a.dia) return null
    bruto = { id: a.id, tipo: a.tipo, versao: a.versao, titulo: a.titulo, dia: a.dia, horaInicio: a.horaInicio, horaFim: null, local: null, criadoPor: null }
  } else {
    if (!compromisso) return null
    const criador = membros.find((m) => m.userId === compromisso.criadoPor)
    bruto = { id: a.id, tipo: a.tipo, versao: a.versao, titulo: compromisso.titulo, dia: compromisso.dia, horaInicio: compromisso.horaInicio, horaFim: compromisso.horaFim, local: compromisso.local, criadoPor: nomeDoMembro(criador) }
  }
  const saida = {} as AvisoParaOMuse
  for (const campo of CAMPOS_DO_AVISO) {
    const v = bruto[campo]
    saida[campo] = typeof v === 'string' || typeof v === 'number' ? v : null
  }
  return saida
}
