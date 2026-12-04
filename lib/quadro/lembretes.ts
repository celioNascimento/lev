import { diasDoCompromisso, somarDias, type Repeticao } from './agenda'
import type { PapelQuadro } from './compras'

// Regras puras dos lembretes do Quadro: validar o lembrete novo, quem pode criar, ver, editar e marcar, a próxima vez de um
// lembrete que repete e como separar a lista na tela. Datas são textos AAAA-MM-DD e horas HH:MM.

export const MAX_TITULO_LEMBRETE = 80
// Quantos lembretes sem fazer a casa pode ter ao mesmo tempo.
export const MAX_LEMBRETES_ABERTOS = 300
// Lembretes feitos (que não repetem) continuam na tela por este tempo, para desfazer um toque sem querer.
export const DIAS_DE_FEITOS = 7

export type Lembrete = {
  id: string
  responsavelId: string
  criadoPor: string | null
  titulo: string
  // A PRÓXIMA vez. Em lembrete que repete, marcar "feito" empurra este dia para a vez seguinte.
  dia: string
  // O dia original: as repetições mensais e anuais são contadas a partir dele (31 não "escorrega" para 30).
  ancora: string
  hora: string | null
  repete: Repeticao
  daFamilia: boolean
  feitoEm: string | null
}

export type EstadoLembrete = 'a_fazer' | 'atrasado' | 'feito'

type Validacao<T> = { ok: true; valor: T } | { ok: false; erro: string }

const DIA = /^\d{4}-\d{2}-\d{2}$/
const HORA = /^([01]\d|2[0-3]):[0-5]\d$/
const REPETICOES: readonly Repeticao[] = ['nao', 'semanal', 'quinzenal', 'mensal', 'anual']
const limpar = (v: unknown) => (typeof v === 'string' ? v.trim().replace(/\s+/g, ' ') : '')

function diaExiste(d: string): boolean {
  if (!DIA.test(d)) return false
  const t = new Date(`${d}T12:00:00Z`)
  return !Number.isNaN(t.getTime()) && t.toISOString().slice(0, 10) === d
}

const dias = (d: string) => Math.round(new Date(`${d}T12:00:00Z`).getTime() / 86_400_000)

export type NovoLembrete = { titulo: string; dia: string; hora: string | null; repete: Repeticao; daFamilia: boolean }

// `hoje` entra de fora para a regra continuar pura: um lembrete novo não nasce para um dia que já passou.
export function validarNovoLembrete(e: { titulo: unknown; dia: unknown; hora?: unknown; repete?: unknown; daFamilia?: unknown }, hoje: string): Validacao<NovoLembrete> {
  const titulo = limpar(e.titulo)
  if (!titulo) return { ok: false, erro: 'Escreva do que você quer ser lembrado.' }
  if (titulo.length > MAX_TITULO_LEMBRETE) return { ok: false, erro: `O lembrete pode ter até ${MAX_TITULO_LEMBRETE} letras.` }
  const dia = typeof e.dia === 'string' ? e.dia : ''
  if (!diaExiste(dia)) return { ok: false, erro: 'Escolha o dia.' }
  if (dia < hoje) return { ok: false, erro: 'Esse dia já passou.' }
  const hora = limpar(e.hora) || null
  if (hora && !HORA.test(hora)) return { ok: false, erro: 'A hora não é válida.' }
  const repete = e.repete === undefined || e.repete === '' ? 'nao' : REPETICOES.find((r) => r === e.repete)
  if (!repete) return { ok: false, erro: 'Escolha como o lembrete se repete.' }
  return { ok: true, valor: { titulo, dia, hora, repete, daFamilia: e.daFamilia === true } }
}

// Adulto cria para qualquer pessoa da família; filho só para si; o tablet só lê.
export function podeCriarLembrete(papel: PapelQuadro, eu: string, responsavelId: string): boolean {
  if (papel === 'adulto') return true
  if (papel === 'filho') return eu === responsavelId
  return false
}

// Lembrete da família aparece para todos (inclusive no tablet); só o adulto cria assim. O do filho é sempre pessoal.
export const podeSerDaFamilia = (papel: PapelQuadro) => papel === 'adulto'

// Quem enxerga (o banco aplica a mesma regra): o da família, todos; o pessoal, só quem recebeu e quem criou.
export const podeVerLembrete = (l: Pick<Lembrete, 'daFamilia' | 'responsavelId' | 'criadoPor'>, eu: string) =>
  l.daFamilia || l.responsavelId === eu || l.criadoPor === eu

// Editar e apagar: quem criou; o adulto também mexe nos da família. Lembrete já feito (que não repete) não se edita.
export const podeEditarLembrete = (l: Pick<Lembrete, 'daFamilia' | 'criadoPor' | 'feitoEm'>, papel: PapelQuadro, eu: string) =>
  papel !== 'quadro' && !l.feitoEm && (l.criadoPor === eu || (papel === 'adulto' && l.daFamilia))

export const podeApagarLembrete = (l: Pick<Lembrete, 'daFamilia' | 'criadoPor'>, papel: PapelQuadro, eu: string) =>
  papel !== 'quadro' && (l.criadoPor === eu || (papel === 'adulto' && l.daFamilia))

// Quem recebeu o lembrete é quem marca como feito.
export const podeMarcarLembrete = (l: Pick<Lembrete, 'responsavelId'>, papel: PapelQuadro, eu: string) => papel !== 'quadro' && l.responsavelId === eu

// A vez seguinte de um lembrete que repete: a primeira, contada a partir do dia original, depois do dia atual e que ainda não passou
// (um lembrete marcado com atraso não nasce atrasado de novo). Sem repetição, não há próxima vez.
export function proximaVez(l: Pick<Lembrete, 'dia' | 'ancora' | 'repete'>, hoje: string): string | null {
  if (l.repete === 'nao') return null
  const de = somarDias(l.dia, 1) > hoje ? somarDias(l.dia, 1) : hoje
  return diasDoCompromisso({ dia: l.ancora, repete: l.repete, repeteAte: null }, de, somarDias(de, 400))[0] ?? null
}

export function estadoDoLembrete(l: Pick<Lembrete, 'dia' | 'feitoEm'>, hoje: string): EstadoLembrete {
  if (l.feitoEm) return 'feito'
  return l.dia < hoje ? 'atrasado' : 'a_fazer'
}

export function rotuloDoDia(dia: string, hoje: string): string {
  const d = dias(dia) - dias(hoje)
  if (d === 0) return 'Hoje'
  if (d === 1) return 'Amanhã'
  if (d === -1) return 'Atrasado há 1 dia'
  if (d < 0) return `Atrasado há ${-d} dias`
  return `${dia.slice(8, 10)}/${dia.slice(5, 7)}`
}

export type LembretesSeparados = { aFazer: Lembrete[]; feitos: Lembrete[] }

// A tela mostra o que falta lembrar (atrasados primeiro, depois por dia e hora) e o que foi feito há pouco.
export function separarLembretes(lembretes: Lembrete[], hoje: string): LembretesSeparados {
  const corte = somarDias(hoje, -DIAS_DE_FEITOS)
  const ordem = (a: Lembrete, b: Lembrete) => a.dia.localeCompare(b.dia) || (a.hora ?? '').localeCompare(b.hora ?? '') || a.titulo.localeCompare(b.titulo, 'pt-BR')
  const aFazer: Lembrete[] = []
  const feitos: Lembrete[] = []
  for (const l of lembretes) {
    if (!l.feitoEm) aFazer.push(l)
    else if (l.feitoEm.slice(0, 10) >= corte) feitos.push(l)
  }
  feitos.sort((a, b) => (b.feitoEm ?? '').localeCompare(a.feitoEm ?? ''))
  return { aFazer: aFazer.sort(ordem), feitos }
}
