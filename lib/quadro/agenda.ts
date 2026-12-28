import type { PapelQuadro } from './compras'

// Regras puras da agenda do Quadro: validar um compromisso novo, calcular as ocorrências de um compromisso que se repete
// e agrupar tudo por dia. Datas são textos AAAA-MM-DD e horas HH:MM (sem fuso: o compromisso é "no dia tal, às tantas").

export type Repeticao = 'nao' | 'semanal' | 'quinzenal' | 'mensal' | 'anual'
export type Resposta = 'vou' | 'nao_vou' | 'talvez'

export const REPETICOES: readonly { id: Repeticao; rotulo: string }[] = [
  { id: 'nao', rotulo: 'Não repete' },
  { id: 'semanal', rotulo: 'Toda semana' },
  { id: 'quinzenal', rotulo: 'A cada 15 dias' },
  { id: 'mensal', rotulo: 'Todo mês' },
  { id: 'anual', rotulo: 'Todo ano' },
]

export const RESPOSTAS: readonly { id: Resposta; rotulo: string }[] = [
  { id: 'vou', rotulo: 'Vou' },
  { id: 'talvez', rotulo: 'Talvez' },
  { id: 'nao_vou', rotulo: 'Não vou' },
]

export const MAX_TITULO = 80
export const MAX_LOCAL = 80
export const MAX_RECADO = 140

export type Compromisso = {
  id: string
  titulo: string
  dia: string
  horaInicio: string | null
  horaFim: string | null
  local: string | null
  repete: Repeticao
  repeteAte: string | null
  soAdultos: boolean
  paraTodos: boolean
  criadoPor: string | null
  // De onde veio: nulo = criado no app; 'muse' = proposto pelo Muse e confirmado por um adulto (selo "via Muse").
  // 'claude' = proposto pelo Claude conectado e confirmado por um adulto (selo "via Claude", docs/passagem-mcp.md, PR 4).
  origem?: 'muse' | 'claude' | null
  // Para quem é: o id de UM adulto da casa. Ausente ou nulo = como sempre foi (docs/passagem-muse-avisos-adultos.md; regras em ./para-quem).
  paraQuem?: string | null
  // Filhos a quem o compromisso se refere (ids de login). Ausente ou vazio = como sempre foi (docs/passagem-compromissos-dos-filhos.md; regras em ./filhos-compromisso).
  filhos?: string[]
}

export type Convite = { compromissoId: string; userId: string; resposta: Resposta | null; recado: string | null }

export type NovoCompromisso = Omit<Compromisso, 'id' | 'criadoPor' | 'origem'>

type Validacao<T> = { ok: true; valor: T } | { ok: false; erro: string }

const DIA = /^\d{4}-\d{2}-\d{2}$/
const HORA = /^([01]\d|2[0-3]):[0-5]\d$/
const limpar = (v: unknown) => (typeof v === 'string' ? v.trim().replace(/\s+/g, ' ') : '')

function diaExiste(d: string): boolean {
  if (!DIA.test(d)) return false
  const t = new Date(`${d}T12:00:00Z`)
  return !Number.isNaN(t.getTime()) && t.toISOString().slice(0, 10) === d
}

export function validarNovoCompromisso(e: {
  titulo: unknown; dia: unknown; horaInicio?: unknown; horaFim?: unknown; local?: unknown; repete?: unknown; repeteAte?: unknown; soAdultos?: unknown; paraTodos?: unknown
}): Validacao<NovoCompromisso> {
  const titulo = limpar(e.titulo)
  if (!titulo) return { ok: false, erro: 'Escreva o nome do compromisso.' }
  if (titulo.length > MAX_TITULO) return { ok: false, erro: `O nome pode ter até ${MAX_TITULO} letras.` }
  const dia = typeof e.dia === 'string' ? e.dia : ''
  if (!diaExiste(dia)) return { ok: false, erro: 'Escolha o dia do compromisso.' }
  const horaInicio = limpar(e.horaInicio) || null
  const horaFim = limpar(e.horaFim) || null
  if (horaInicio && !HORA.test(horaInicio)) return { ok: false, erro: 'A hora de início não é válida.' }
  if (horaFim && !HORA.test(horaFim)) return { ok: false, erro: 'A hora de término não é válida.' }
  if (horaFim && !horaInicio) return { ok: false, erro: 'Para marcar o término, informe também a hora de início.' }
  if (horaFim && horaInicio && horaFim <= horaInicio) return { ok: false, erro: 'O término precisa ser depois do início.' }
  const local = limpar(e.local)
  if (local.length > MAX_LOCAL) return { ok: false, erro: `O local pode ter até ${MAX_LOCAL} letras.` }
  const repete = (e.repete ?? 'nao') as Repeticao
  if (!REPETICOES.some((r) => r.id === repete)) return { ok: false, erro: 'Escolha como o compromisso se repete.' }
  const ate = limpar(e.repeteAte) || null
  if (ate && repete === 'nao') return { ok: false, erro: 'A data final só vale para compromisso que se repete.' }
  if (ate && !diaExiste(ate)) return { ok: false, erro: 'A data final não é válida.' }
  if (ate && ate < dia) return { ok: false, erro: 'A data final precisa ser depois do primeiro dia.' }
  return {
    ok: true,
    valor: { titulo, dia, horaInicio, horaFim, local: local || null, repete, repeteAte: ate, soAdultos: e.soAdultos === true, paraTodos: e.paraTodos !== false },
  }
}

// ---- datas ----

const paraTempo = (d: string) => new Date(`${d}T12:00:00Z`)
const paraDia = (t: Date) => t.toISOString().slice(0, 10)

export function somarDias(d: string, n: number): string {
  const t = paraTempo(d)
  t.setUTCDate(t.getUTCDate() + n)
  return paraDia(t)
}

const ultimoDiaDoMes = (ano: number, mes0: number) => new Date(Date.UTC(ano, mes0 + 1, 0)).getUTCDate()

// A n-ésima ocorrência de um compromisso que se repete por mês ou ano. Dia que o mês não tem (31, 29/02) cai no último dia do mês.
function ocorrenciaMensalAnual(inicio: string, passo: 'mensal' | 'anual', n: number): string {
  const [a, m, d] = inicio.split('-').map(Number)
  const meses = passo === 'mensal' ? n : n * 12
  const total = a * 12 + (m - 1) + meses
  const ano = Math.floor(total / 12)
  const mes0 = total % 12
  const dia = Math.min(d, ultimoDiaDoMes(ano, mes0))
  return `${String(ano).padStart(4, '0')}-${String(mes0 + 1).padStart(2, '0')}-${String(dia).padStart(2, '0')}`
}

// Os dias em que o compromisso acontece dentro de [de, ate] (inclusive).
export function diasDoCompromisso(c: Pick<Compromisso, 'dia' | 'repete' | 'repeteAte'>, de: string, ate: string): string[] {
  const fim = c.repeteAte && c.repeteAte < ate ? c.repeteAte : ate
  if (c.dia > fim) return []
  if (c.repete === 'nao') return c.dia >= de && c.dia <= fim ? [c.dia] : []
  const dias: string[] = []
  if (c.repete === 'semanal' || c.repete === 'quinzenal') {
    const passo = c.repete === 'semanal' ? 7 : 14
    const ms = (paraTempo(de).getTime() - paraTempo(c.dia).getTime()) / 86_400_000
    let d = ms <= 0 ? c.dia : somarDias(c.dia, Math.ceil(ms / passo) * passo)
    for (; d <= fim && dias.length < 400; d = somarDias(d, passo)) dias.push(d)
    return dias
  }
  for (let n = 0; n < 5000; n++) {
    const d = ocorrenciaMensalAnual(c.dia, c.repete, n)
    if (d > fim) break
    if (d >= de) dias.push(d)
  }
  return dias
}

export type Ocorrencia = { dia: string; compromisso: Compromisso }

// Tudo o que acontece entre [de, ate], em ordem de dia e de hora (sem hora = "o dia todo", vem primeiro).
export function ocorrenciasEntre(compromissos: Compromisso[], de: string, ate: string): Ocorrencia[] {
  const todas = compromissos.flatMap((c) => diasDoCompromisso(c, de, ate).map((dia) => ({ dia, compromisso: c })))
  return todas.sort((a, b) => a.dia.localeCompare(b.dia) || (a.compromisso.horaInicio ?? '').localeCompare(b.compromisso.horaInicio ?? '') || a.compromisso.titulo.localeCompare(b.compromisso.titulo, 'pt-BR'))
}

export type DiaDaAgenda = { dia: string; itens: Ocorrencia[] }

export function agruparPorDia(ocorrencias: Ocorrencia[]): DiaDaAgenda[] {
  const dias: DiaDaAgenda[] = []
  for (const o of ocorrencias) {
    const ultimo = dias[dias.length - 1]
    if (ultimo?.dia === o.dia) ultimo.itens.push(o)
    else dias.push({ dia: o.dia, itens: [o] })
  }
  return dias
}

// ---- o que já passou ----

// Compromisso com hora de início e sem hora de término vale por 1 hora (decidido pelo Célio em 14/12).
export const DURACAO_PADRAO_EM_MINUTOS = 60
const ULTIMO_MINUTO_DO_DIA = 23 * 60 + 59

const emMinutos = (h: string) => Number(h.slice(0, 2)) * 60 + Number(h.slice(3, 5))

// A hora ("HH:MM") em que o compromisso termina no dia dele: a hora de término; sem ela, o início + 1h (no máximo 23:59, pois o dia seguinte já corta).
// Nulo = sem hora de início ("o dia todo"): vale até o fim do dia.
export function horaDoFim(c: Pick<Compromisso, 'horaInicio' | 'horaFim'>): string | null {
  if (c.horaFim) return c.horaFim
  if (!c.horaInicio) return null
  const fim = Math.min(emMinutos(c.horaInicio) + DURACAO_PADRAO_EM_MINUTOS, ULTIMO_MINUTO_DO_DIA)
  return `${String(Math.floor(fim / 60)).padStart(2, '0')}:${String(fim % 60).padStart(2, '0')}`
}

// A ocorrência já terminou? `hoje` é AAAA-MM-DD e `agora` é HH:MM, os dois no fuso de São Paulo. No minuto exato do término ainda vale.
export function jaPassou(o: Pick<Ocorrencia, 'dia' | 'compromisso'>, hoje: string, agora: string): boolean {
  if (o.dia !== hoje) return o.dia < hoje
  const fim = horaDoFim(o.compromisso)
  return fim !== null && fim < agora
}

// A agenda sem o que já passou; dia que ficou vazio sai junto.
export function semOsQueJaPassaram(dias: readonly DiaDaAgenda[], hoje: string, agora: string): DiaDaAgenda[] {
  return dias
    .map((d) => ({ dia: d.dia, itens: d.itens.filter((o) => !jaPassou(o, hoje, agora)) }))
    .filter((d) => d.itens.length > 0)
}

// "19:30" ou "19:30 às 21:00"; sem hora, "O dia todo".
export function rotuloDaHora(c: Pick<Compromisso, 'horaInicio' | 'horaFim'>): string {
  if (!c.horaInicio) return 'O dia todo'
  return c.horaFim ? `${c.horaInicio} às ${c.horaFim}` : c.horaInicio
}

// ---- convites ----

export type Membro = { userId: string; nome: string | null; papel: PapelQuadro }

// Quem pode ser convidado: todos da casa, menos o tablet. Em compromisso "só adultos", só os adultos.
export function convidaveis(membros: Membro[], soAdultos: boolean): Membro[] {
  return membros.filter((m) => m.papel !== 'quadro' && (!soAdultos || m.papel === 'adulto'))
}

export type ResumoDeRespostas = { vou: number; talvez: number; naoVou: number; semResposta: number }

export function resumirRespostas(convites: Convite[]): ResumoDeRespostas {
  const r = { vou: 0, talvez: 0, naoVou: 0, semResposta: 0 }
  for (const c of convites) {
    if (c.resposta === 'vou') r.vou++
    else if (c.resposta === 'talvez') r.talvez++
    else if (c.resposta === 'nao_vou') r.naoVou++
    else r.semResposta++
  }
  return r
}

export const nomeDoMembro = (m: Membro | undefined): string => m?.nome?.trim() || 'Alguém da família'

// Só adulto cria compromisso (decisão do Célio: filho recebe convites e faz pedidos; o tablet só lê).
export const podeCriarCompromisso = (papel: PapelQuadro) => papel === 'adulto'

// ---- edição ----

// Mudou o dia ou a hora? Então as respostas antigas (Vou / Talvez / Não vou) deixam de valer e todos respondem de novo.
// Mudar só o nome, o local, a repetição ou quem é convidado não zera nada (decidido pelo Célio em 08/12).
export function mudouDiaOuHora(
  antes: Pick<Compromisso, 'dia' | 'horaInicio' | 'horaFim'>,
  depois: Pick<NovoCompromisso, 'dia' | 'horaInicio' | 'horaFim'>,
): boolean {
  return antes.dia !== depois.dia || antes.horaInicio !== depois.horaInicio || antes.horaFim !== depois.horaFim
}

// O que fazer com os convites para chegar na lista desejada: quem entra e quem sai. Quem fica mantém a resposta.
export function diferencaDeConvites(atuais: string[], desejados: string[]): { adicionar: string[]; remover: string[] } {
  const tem = new Set(atuais)
  const quer = new Set(desejados)
  return { adicionar: [...quer].filter((u) => !tem.has(u)), remover: [...tem].filter((u) => !quer.has(u)) }
}

// Só adulto edita compromisso (qualquer adulto da casa, não só quem criou; decidido pelo Célio em 08/12).
export const podeEditarCompromisso = (papel: PapelQuadro) => papel === 'adulto'
