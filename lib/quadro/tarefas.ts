import { somarDias, type Membro } from './agenda'
import type { PapelQuadro } from './compras'

// Regras puras das tarefas do Quadro: validar a tarefa nova, quem pode criar, em que estado ela está,
// o prazo da tarefa da semana seguinte e como separar a lista na tela. Datas são textos AAAA-MM-DD.

export const MAX_TITULO_TAREFA = 80
export const MAX_MATERIA = 40
// Quantas tarefas sem conferência a casa pode ter ao mesmo tempo (evita a lista crescer sem fim).
export const MAX_TAREFAS_ABERTAS = 200
// Tarefas conferidas aparecem na tela por este tempo, depois somem da lista (continuam no banco).
export const DIAS_DE_CONFERIDAS = 14

export type Tarefa = {
  id: string
  responsavelId: string
  criadoPor: string | null
  titulo: string
  materia: string | null
  prazo: string
  repeteSemanal: boolean
  // Privada: só quem recebeu a tarefa e os adultos leem (o irmão e o tablet não).
  privada: boolean
  feitaEm: string | null
  conferidaEm: string | null
}

export type EstadoTarefa = 'a_fazer' | 'atrasada' | 'feita' | 'conferida'

type Validacao<T> = { ok: true; valor: T } | { ok: false; erro: string }

const DIA = /^\d{4}-\d{2}-\d{2}$/
const limpar = (v: unknown) => (typeof v === 'string' ? v.trim().replace(/\s+/g, ' ') : '')

function diaExiste(d: string): boolean {
  if (!DIA.test(d)) return false
  const t = new Date(`${d}T12:00:00Z`)
  return !Number.isNaN(t.getTime()) && t.toISOString().slice(0, 10) === d
}

const dias = (d: string) => Math.round(new Date(`${d}T12:00:00Z`).getTime() / 86_400_000)

export type NovaTarefa = { titulo: string; materia: string | null; prazo: string; repeteSemanal: boolean; privada: boolean }

// `hoje` entra de fora para a regra continuar pura: um prazo que já passou não faz sentido numa tarefa nova.
export function validarNovaTarefa(e: { titulo: unknown; materia?: unknown; prazo: unknown; repeteSemanal?: unknown; privada?: unknown }, hoje: string): Validacao<NovaTarefa> {
  const titulo = limpar(e.titulo)
  if (!titulo) return { ok: false, erro: 'Escreva o que precisa ser feito.' }
  if (titulo.length > MAX_TITULO_TAREFA) return { ok: false, erro: `A tarefa pode ter até ${MAX_TITULO_TAREFA} letras.` }
  const materia = limpar(e.materia)
  if (materia.length > MAX_MATERIA) return { ok: false, erro: `A matéria pode ter até ${MAX_MATERIA} letras.` }
  const prazo = typeof e.prazo === 'string' ? e.prazo : ''
  if (!diaExiste(prazo)) return { ok: false, erro: 'Escolha o prazo.' }
  if (prazo < hoje) return { ok: false, erro: 'Esse prazo já passou.' }
  return { ok: true, valor: { titulo, materia: materia || null, prazo, repeteSemanal: e.repeteSemanal === true, privada: e.privada === true } }
}

// Quem pode ser responsável: adultos e filhos (o tablet nunca recebe tarefa).
export const podeReceberTarefa = (papel: PapelQuadro) => papel === 'adulto' || papel === 'filho'

// Adulto cria para qualquer pessoa da família; filho só para si; o tablet só lê.
export function podeCriarTarefa(papel: PapelQuadro, eu: string, responsavelId: string): boolean {
  if (papel === 'adulto') return true
  if (papel === 'filho') return eu === responsavelId
  return false
}

// Quem enxerga a tarefa (o banco aplica a mesma regra): a pública, todos da família; a privada, só quem recebeu e os adultos.
export const podeVerTarefa = (t: Pick<Tarefa, 'privada' | 'responsavelId'>, papel: PapelQuadro, eu: string) =>
  !t.privada || t.responsavelId === eu || papel === 'adulto'

// Editar tudo (título, prazo, quem faz...): o adulto, ou o filho que criou a tarefa para si. Só até ser conferida.
export const podeEditarTarefa = (t: Pick<Tarefa, 'criadoPor' | 'responsavelId' | 'conferidaEm'>, papel: PapelQuadro, eu: string) =>
  !t.conferidaEm && (papel === 'adulto' || (papel === 'filho' && t.criadoPor === eu && t.responsavelId === eu))

// Esconder ou mostrar a tarefa para o irmão: quem recebeu a tarefa, ou um adulto. Só até ser conferida.
export const podeMudarPrivacidade = (t: Pick<Tarefa, 'responsavelId' | 'conferidaEm'>, papel: PapelQuadro, eu: string) =>
  !t.conferidaEm && papel !== 'quadro' && (papel === 'adulto' || t.responsavelId === eu)

// Tarefa de filho precisa de conferência do adulto. Tarefa de adulto fecha quando ele marca como feita.
export const precisaConferir = (papelDoResponsavel: PapelQuadro) => papelDoResponsavel === 'filho'

export function estadoDaTarefa(t: Pick<Tarefa, 'prazo' | 'feitaEm' | 'conferidaEm'>, hoje: string): EstadoTarefa {
  if (t.conferidaEm) return 'conferida'
  if (t.feitaEm) return 'feita'
  return t.prazo < hoje ? 'atrasada' : 'a_fazer'
}

// A tarefa da semana seguinte vence 7 dias depois. Se a conferência veio tarde e esse dia já passou,
// pula para a próxima semana que ainda não passou (não nasce tarefa já atrasada).
export function proximoPrazo(prazo: string, hoje: string): string {
  let p = somarDias(prazo, 7)
  while (p < hoje) p = somarDias(p, 7)
  return p
}

export function rotuloDoPrazo(prazo: string, hoje: string): string {
  const d = dias(prazo) - dias(hoje)
  if (d === 0) return 'Hoje'
  if (d === 1) return 'Amanhã'
  if (d === -1) return 'Atrasada 1 dia'
  if (d < 0) return `Atrasada ${-d} dias`
  return `${prazo.slice(8, 10)}/${prazo.slice(5, 7)}`
}

export type TarefasSeparadas = { aFazer: Tarefa[]; aguardando: Tarefa[]; conferidas: Tarefa[] }

// A tela mostra três blocos: o que falta fazer (as atrasadas primeiro, depois por prazo), o que espera conferência
// e o que foi conferido há pouco.
export function separarTarefas(tarefas: Tarefa[], hoje: string): TarefasSeparadas {
  const corte = somarDias(hoje, -DIAS_DE_CONFERIDAS)
  const porPrazo = (a: Tarefa, b: Tarefa) => a.prazo.localeCompare(b.prazo) || a.titulo.localeCompare(b.titulo)
  const aFazer: Tarefa[] = []
  const aguardando: Tarefa[] = []
  const conferidas: Tarefa[] = []
  for (const t of tarefas) {
    const e = estadoDaTarefa(t, hoje)
    if (e === 'conferida') {
      if ((t.conferidaEm ?? '').slice(0, 10) >= corte) conferidas.push(t)
    } else if (e === 'feita') aguardando.push(t)
    else aFazer.push(t)
  }
  conferidas.sort((a, b) => (b.conferidaEm ?? '').localeCompare(a.conferidaEm ?? ''))
  return { aFazer: aFazer.sort(porPrazo), aguardando: aguardando.sort(porPrazo), conferidas }
}

// Quem pode receber tarefa, para a lista de "Para quem" do formulário (adulto escolhe; filho só se vê).
export function responsaveis(membros: Membro[], papel: PapelQuadro, eu: string): Membro[] {
  const possiveis = membros.filter((m) => podeReceberTarefa(m.papel))
  return papel === 'adulto' ? possiveis : possiveis.filter((m) => m.userId === eu)
}
