// A análise do Levia (docs/passagem-analises.md): pontos de atenção, comparativo com o mês anterior, próximos dias e frases prontas.
// Só regras puras, sem banco nem rede, e sem IA: a mesma conta alimenta a tela e a rota do Muse. Quem chama já tirou o presente oculto,
// os menores, os veículos, os projetos e os investimentos (eles nunca chegam aqui). Tudo sai agregado, nunca lançamento individual.

import { formatarReais } from '@/lib/financas/formatar'
import { deslocarMes } from '@/lib/financas/periodo'
import type { FolhaDeGasto } from '@/lib/muse/orcamento'
import { somarDias } from '@/lib/quadro/agenda'

export const DIAS_A_FRENTE = 7
// Teto: a partir de 80% usado vira aviso; a partir de 100%, "estourou".
export const LIMITE_PERTO_DO_TETO = 80
// Frase de comparativo só quando a diferença é relevante (para não gritar por centavos).
export const MIN_VARIACAO_FRASE = 20
export const MIN_DIFERENCA_FRASE = 50
export const MAX_FRASES_COMPARATIVO = 3
export const MAX_LINHAS_COMPARATIVO = 12

const NOMES_MES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro']
const nomeDoMes = (mes: string) => NOMES_MES[Number(mes.slice(5, 7)) - 1] ?? mes
const centavos = (n: number) => Math.round(n * 100) / 100 + 0
const umaCasa = (n: number) => Math.round(n * 10) / 10 + 0
const ehData = (v: unknown): v is string => typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v)

// ---- entradas (já filtradas por quem lê) ----

export type LinhaDeTeto = { grupo: string; sub: string | null; teto: number; gasto: number }
export type SituacaoDaConta = 'paga' | 'atrasada' | 'vence-hoje' | 'vence-em-breve' | 'a-vencer' | 'no-cartao'
export type ContaDaAnalise = { nome: string; valor: number; vencimento: string; situacao: SituacaoDaConta }
export type ItemDeAgenda = { tipo: 'compromisso' | 'tarefa' | 'compra'; titulo: string; dia: string | null; hora: string | null }

export type EntradaDaAnalise = {
  hoje: string // AAAA-MM-DD
  tetos: LinhaDeTeto[]
  atual: readonly FolhaDeGasto[] // gasto do mês, do dia 1 até hoje
  anterior: readonly FolhaDeGasto[] // gasto do mês anterior, do dia 1 até o mesmo dia
  contas: ContaDaAnalise[]
  agenda: ItemDeAgenda[]
  sobraDoMes: number | null
}

// ---- saídas (nomes de campo fixos: a lista branca do Muse usa os mesmos) ----

export type PontoDeAtencao = { id: string; tipo: 'teto' | 'conta' | 'sobra'; titulo: string; detalhe: string; urgente: boolean }
export type SubDoComparativo = { sub: string; atual: number; anterior: number; diferenca: number }
// `subs` só serve à tela (tocar na categoria abre as subcategorias); a lista branca do Muse não leva lista dentro de campo.
export type LinhaDoComparativo = { grupo: string; atual: number; anterior: number; diferenca: number; variacaoPercentual: number | null; subs: SubDoComparativo[] }
export type ResumoDaAnalise = { sobraDoMes: number | null; gastoAtual: number; gastoAnterior: number; variacaoPercentual: number | null; pontos: number; urgentes: number }
export type ItemProximo = { id: string; tipo: 'conta' | 'compromisso' | 'tarefa'; titulo: string; dia: string; hora: string | null; detalhe: string | null }
export type Analise = {
  hoje: string
  mes: string
  mesAnterior: string
  ateODia: number
  resumo: ResumoDaAnalise
  atencao: PontoDeAtencao[]
  comparativo: LinhaDoComparativo[]
  proximosDias: ItemProximo[]
  frases: string[]
}

// ---- datas ----

export const diasNoMes = (mes: string): number => new Date(Date.UTC(Number(mes.slice(0, 4)), Number(mes.slice(5, 7)), 0)).getUTCDate()

// O dia até onde os dois meses são comparados: o dia de hoje, limitado ao tamanho do mês anterior (31/03 compara com 28/02, o mês inteiro).
export function diaDaComparacao(hoje: string): { mes: string; mesAnterior: string; ateODia: number; ateODiaAnterior: number } {
  const mes = hoje.slice(0, 7)
  const mesAnterior = deslocarMes(mes, -1)
  const ateODia = Number(hoje.slice(8, 10))
  return { mes, mesAnterior, ateODia, ateODiaAnterior: Math.min(ateODia, diasNoMes(mesAnterior)) }
}

// ---- pontos de atenção ----

const nomeDoTeto = (l: LinhaDeTeto) => (l.sub ? `${l.grupo} › ${l.sub}` : l.grupo)

export function pontosDeAtencao(e: Pick<EntradaDaAnalise, 'tetos' | 'contas' | 'sobraDoMes'>): PontoDeAtencao[] {
  const saida: PontoDeAtencao[] = []
  for (const l of e.tetos) {
    if (!(l.teto > 0)) continue
    const percentual = (l.gasto / l.teto) * 100
    if (percentual < LIMITE_PERTO_DO_TETO) continue
    const estourou = l.gasto > l.teto
    const nome = nomeDoTeto(l)
    saida.push({
      id: `teto:${l.grupo}:${l.sub ?? ''}`,
      tipo: 'teto',
      titulo: estourou ? `${nome}: passou do teto` : `${nome}: perto do teto`,
      detalhe: estourou
        ? `Gastou ${formatarReais(l.gasto)} de ${formatarReais(l.teto)} (${Math.round(percentual)}%): ${formatarReais(centavos(l.gasto - l.teto))} acima.`
        : `Gastou ${formatarReais(l.gasto)} de ${formatarReais(l.teto)} (${Math.round(percentual)}%): restam ${formatarReais(centavos(l.teto - l.gasto))}.`,
      urgente: estourou,
    })
  }
  for (const c of e.contas) {
    if (c.situacao !== 'atrasada' && c.situacao !== 'vence-hoje') continue
    saida.push({
      id: `conta:${c.nome}:${c.vencimento}`,
      tipo: 'conta',
      titulo: c.situacao === 'atrasada' ? `${c.nome}: atrasada` : `${c.nome}: vence hoje`,
      detalhe: `${formatarReais(c.valor)}, vencimento ${dataCurta(c.vencimento)}.`,
      urgente: true,
    })
  }
  if (e.sobraDoMes !== null && e.sobraDoMes < 0) {
    saida.push({ id: 'sobra:mes', tipo: 'sobra', titulo: 'A sobra do mês está negativa', detalhe: `Faltam ${formatarReais(centavos(-e.sobraDoMes))} para fechar o mês.`, urgente: true })
  }
  // Urgentes primeiro (sobra, contas, tetos estourados); depois os tetos só "perto". A ordenação é estável: dentro de cada tipo vale a ordem de entrada.
  const ordem = { sobra: 0, conta: 1, teto: 2 } as const
  return saida.sort((x, y) => Number(y.urgente) - Number(x.urgente) || ordem[x.tipo] - ordem[y.tipo])
}

const dataCurta = (dia: string) => `${dia.slice(8, 10)}/${dia.slice(5, 7)}`

// ---- comparativo ----

function porGrupo(folhas: readonly FolhaDeGasto[]): Map<string, number> {
  const m = new Map<string, number>()
  for (const f of folhas) m.set(f.grupo, centavos((m.get(f.grupo) ?? 0) + f.total))
  return m
}

const SEM_SUB = 'Sem subcategoria'

function subsDoGrupo(grupo: string, atual: readonly FolhaDeGasto[], anterior: readonly FolhaDeGasto[]): SubDoComparativo[] {
  const doGrupo = (fs: readonly FolhaDeGasto[]) => fs.filter((x) => x.grupo === grupo)
  const a = doGrupo(atual)
  const b = doGrupo(anterior)
  // Categoria sem nenhuma subcategoria nomeada não tem o que abrir.
  if (![...a, ...b].some((x) => x.sub)) return []
  const soma = (fs: FolhaDeGasto[]) => {
    const m = new Map<string, number>()
    for (const x of fs) m.set(x.sub ?? SEM_SUB, centavos((m.get(x.sub ?? SEM_SUB) ?? 0) + x.total))
    return m
  }
  const sa = soma(a)
  const sb = soma(b)
  return [...new Set([...sa.keys(), ...sb.keys()])]
    .map((sub) => ({ sub, atual: sa.get(sub) ?? 0, anterior: sb.get(sub) ?? 0, diferenca: centavos((sa.get(sub) ?? 0) - (sb.get(sub) ?? 0)) }))
    .filter((x) => x.atual !== 0 || x.anterior !== 0)
    .sort((x, y) => Math.abs(y.diferenca) - Math.abs(x.diferenca) || x.sub.localeCompare(y.sub, 'pt-BR'))
}

// Gasto por categoria: mês atual até hoje contra o mês anterior até o mesmo dia. Maior diferença (em reais) primeiro.
export function comparativoDeGastos(atual: readonly FolhaDeGasto[], anterior: readonly FolhaDeGasto[]): LinhaDoComparativo[] {
  const a = porGrupo(atual)
  const b = porGrupo(anterior)
  return [...new Set([...a.keys(), ...b.keys()])]
    .map((grupo) => {
      const valorA = a.get(grupo) ?? 0
      const valorB = b.get(grupo) ?? 0
      const diferenca = centavos(valorA - valorB)
      return { grupo, atual: valorA, anterior: valorB, diferenca, variacaoPercentual: valorB > 0 ? umaCasa((diferenca / valorB) * 100) : null, subs: subsDoGrupo(grupo, atual, anterior) }
    })
    .filter((l) => l.atual !== 0 || l.anterior !== 0)
    .sort((x, y) => Math.abs(y.diferenca) - Math.abs(x.diferenca) || x.grupo.localeCompare(y.grupo, 'pt-BR'))
    .slice(0, MAX_LINHAS_COMPARATIVO)
}

// ---- próximos dias ----

export function proximosDias(e: Pick<EntradaDaAnalise, 'hoje' | 'contas' | 'agenda'>, dias = DIAS_A_FRENTE): ItemProximo[] {
  const ate = somarDias(e.hoje, dias)
  const dentro = (dia: string | null): dia is string => ehData(dia) && dia >= e.hoje && dia <= ate
  const contas: ItemProximo[] = e.contas
    .filter((c) => c.situacao !== 'paga' && c.situacao !== 'no-cartao' && c.situacao !== 'atrasada' && dentro(c.vencimento))
    .map((c) => ({ id: `conta:${c.nome}:${c.vencimento}`, tipo: 'conta', titulo: c.nome, dia: c.vencimento, hora: null, detalhe: formatarReais(c.valor) }))
  const agenda: ItemProximo[] = e.agenda.flatMap((i) =>
    (i.tipo === 'compromisso' || i.tipo === 'tarefa') && dentro(i.dia) ? [{ id: `${i.tipo}:${i.titulo}:${i.dia}:${i.hora ?? ''}`, tipo: i.tipo, titulo: i.titulo, dia: i.dia, hora: i.hora, detalhe: null }] : [],
  )
  return [...contas, ...agenda].sort((x, y) => x.dia.localeCompare(y.dia) || (x.hora ?? '99:99').localeCompare(y.hora ?? '99:99') || x.titulo.localeCompare(y.titulo, 'pt-BR'))
}

// ---- frases ----

const plural = (n: number, um: string, varios: string) => `${n} ${n === 1 ? um : varios}`

export function frasesProntas(comparativo: readonly LinhaDoComparativo[], proximos: readonly ItemProximo[], mesAnterior: string, ateODia: number): string[] {
  const frases: string[] = []
  const relevantes = comparativo.filter((l) => l.variacaoPercentual !== null && Math.abs(l.variacaoPercentual) >= MIN_VARIACAO_FRASE && Math.abs(l.diferenca) >= MIN_DIFERENCA_FRASE)
  for (const l of relevantes.slice(0, MAX_FRASES_COMPARATIVO)) {
    const pct = Math.abs(Math.round(l.variacaoPercentual as number))
    const sentido = l.diferenca > 0 ? 'a mais' : 'a menos'
    frases.push(`${l.grupo}: ${pct}% ${sentido} que em ${nomeDoMes(mesAnterior)} (até o dia ${ateODia}), ${formatarReais(Math.abs(l.diferenca))} ${sentido}.`)
  }
  // Categoria nova (sem gasto no mês anterior) também merece uma linha, se for relevante.
  for (const l of comparativo.filter((x) => x.variacaoPercentual === null && x.atual >= MIN_DIFERENCA_FRASE).slice(0, MAX_FRASES_COMPARATIVO - frases.length)) {
    frases.push(`${l.grupo}: ${formatarReais(l.atual)} neste mês e nada em ${nomeDoMes(mesAnterior)} (até o dia ${ateODia}).`)
  }
  const contas = proximos.filter((p) => p.tipo === 'conta')
  const outros = proximos.length - contas.length
  if (proximos.length > 0) {
    const partes = [contas.length > 0 ? plural(contas.length, 'conta a pagar', 'contas a pagar') : null, outros > 0 ? plural(outros, 'compromisso ou tarefa', 'compromissos ou tarefas') : null].filter(Boolean)
    frases.push(`Nos próximos ${DIAS_A_FRENTE} dias: ${partes.join(' e ')}.`)
  } else {
    frases.push(`Nada a pagar nem compromissos nos próximos ${DIAS_A_FRENTE} dias.`)
  }
  return frases
}

// ---- resumo, frase do topo e rótulo do dia ----

const totalDe = (fs: readonly FolhaDeGasto[]) => centavos(fs.reduce((t, x) => t + x.total, 0))

export function resumirAnalise(e: Pick<EntradaDaAnalise, 'atual' | 'anterior' | 'sobraDoMes'>, atencao: readonly PontoDeAtencao[]): ResumoDaAnalise {
  const gastoAtual = totalDe(e.atual)
  const gastoAnterior = totalDe(e.anterior)
  return {
    sobraDoMes: e.sobraDoMes,
    gastoAtual,
    gastoAnterior,
    variacaoPercentual: gastoAnterior > 0 ? umaCasa(((gastoAtual - gastoAnterior) / gastoAnterior) * 100) : null,
    pontos: atencao.length,
    urgentes: atencao.filter((p) => p.urgente).length,
  }
}

// A frase de cima da tela: o que é urgente primeiro; sem urgência, a primeira frase pronta (comparativo, depois a semana).
export function fraseDoTopo(a: Pick<Analise, 'atencao' | 'frases'>): string {
  const urgente = a.atencao.find((p) => p.urgente)
  return urgente ? `${urgente.titulo}. ${urgente.detalhe}` : (a.frases[0] ?? '')
}

// "+ 20%", "− 67%", "igual" ou "novo" (sem gasto no mês anterior). O sinal vai escrito: a cor sozinha não basta.
export function rotuloDaVariacao(l: { variacaoPercentual: number | null }): string {
  if (l.variacaoPercentual === null) return 'novo'
  if (l.variacaoPercentual === 0) return 'igual'
  return `${l.variacaoPercentual > 0 ? '+' : '−'} ${Math.abs(Math.round(l.variacaoPercentual))}%`
}

const DIAS_CURTOS = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb']

// "Hoje", "Amanhã" ou "seg 15/12".
export function rotuloDoDia(dia: string, hoje: string): string {
  if (dia === hoje) return 'Hoje'
  if (dia === somarDias(hoje, 1)) return 'Amanhã'
  return `${DIAS_CURTOS[new Date(`${dia}T12:00:00Z`).getUTCDay()]} ${dataCurta(dia)}`
}

// ---- tudo junto ----

export function montarAnalise(e: EntradaDaAnalise): Analise {
  const { mes, mesAnterior, ateODia } = diaDaComparacao(e.hoje)
  const comparativo = comparativoDeGastos(e.atual, e.anterior)
  const proximos = proximosDias(e)
  const atencao = pontosDeAtencao(e)
  return {
    hoje: e.hoje,
    mes,
    mesAnterior,
    ateODia,
    resumo: resumirAnalise(e, atencao),
    atencao,
    comparativo,
    proximosDias: proximos,
    frases: frasesProntas(comparativo, proximos, mesAnterior, ateODia),
  }
}

// ---- leitura segura das respostas já filtradas do Muse (campo fora do formato = linha descartada) ----

const SITUACOES: readonly string[] = ['paga', 'atrasada', 'vence-hoje', 'vence-em-breve', 'a-vencer', 'no-cartao']
type Registro = Record<string, unknown>

export function contasDaAnalise(linhas: readonly Registro[]): ContaDaAnalise[] {
  return linhas.flatMap((r) =>
    typeof r.nome === 'string' && typeof r.valor === 'number' && ehData(r.vencimento) && typeof r.situacao === 'string' && SITUACOES.includes(r.situacao)
      ? [{ nome: r.nome, valor: r.valor, vencimento: r.vencimento, situacao: r.situacao as SituacaoDaConta }]
      : [],
  )
}

export function agendaDaAnalise(linhas: readonly Registro[]): ItemDeAgenda[] {
  return linhas.flatMap((r) =>
    typeof r.titulo === 'string' && (r.tipo === 'compromisso' || r.tipo === 'tarefa' || r.tipo === 'compra')
      ? [{ tipo: r.tipo, titulo: r.titulo, dia: ehData(r.dia) ? r.dia : null, hora: typeof r.hora === 'string' ? r.hora : null }]
      : [],
  )
}

export function tetosDaAnalise(linhas: readonly Registro[]): LinhaDeTeto[] {
  return linhas.flatMap((r) =>
    typeof r.grupo === 'string' && typeof r.teto === 'number' && typeof r.gasto === 'number' ? [{ grupo: r.grupo, sub: typeof r.sub === 'string' ? r.sub : null, teto: r.teto, gasto: r.gasto }] : [],
  )
}
