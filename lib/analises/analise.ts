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
// Soluções (causa do mês negativo e alerta de ritmo): limites em constantes, como os de cima.
// A renda "não entrou" quando o entrado do mês é menos que esta parte do que entrou no mês anterior inteiro.
export const RENDA_ATRASADA_ATE = 0.5
// A fatura "pesa" quando é esta parte (ou mais) de tudo o que saiu (conta + fatura).
export const PESO_DA_FATURA = 0.25
// O alerta de ritmo só começa depois destes dias do mês (antes disso a média por dia engana) e olha até estes dias à frente.
export const DIA_MINIMO_DO_RITMO = 7
export const MAX_ALERTAS_DE_RITMO = 3
export const MAX_BARRAS_DE_TETO = 3
export const RITMO_URGENTE_EM_DIAS = 3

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
  // Do caixa do mês (opcionais: sem eles, as soluções de causa simplesmente não aparecem).
  caixa?: { entrou: number; saiu: number; fatura: number; faturaAberta: boolean }
  entrouNoMesAnterior?: number | null // o mês anterior inteiro
}

// ---- saídas (nomes de campo fixos: a lista branca do Muse usa os mesmos) ----

export type PontoDeAtencao = { id: string; tipo: 'teto' | 'conta' | 'sobra'; titulo: string; detalhe: string; urgente: boolean }
export type SubDoComparativo = { sub: string; atual: number; anterior: number; diferenca: number }
// `subs` só serve à tela (tocar na categoria abre as subcategorias); a lista branca do Muse não leva lista dentro de campo.
export type LinhaDoComparativo = { grupo: string; atual: number; anterior: number; diferenca: number; variacaoPercentual: number | null; subs: SubDoComparativo[] }
export type ResumoDaAnalise = { sobraDoMes: number | null; gastoAtual: number; gastoAnterior: number; variacaoPercentual: number | null; pontos: number; urgentes: number }
export type ItemProximo = { id: string; tipo: 'conta' | 'compromisso' | 'tarefa'; titulo: string; dia: string; hora: string | null; detalhe: string | null }
// Uma solução: um número, o que explica e o que fazer. `rota` é só uma chave; a tela decide para onde ela leva (ROTA_DA_SOLUCAO).
export type CausaDaSolucao = { rotulo: string; detalhe: string; valor: number }
export type Solucao = {
  id: string
  tipo: 'causa' | 'ritmo'
  urgente: boolean
  titulo: string
  valor: number // o número grande do card
  causas: CausaDaSolucao[]
  acao: { texto: string; destino: 'renda' | 'cartao' | 'mes' | 'orcamentos' }
}
// Uma barra de teto da tela: a categoria, quanto gastou, o teto e a porcentagem (pode passar de 100).
export type BarraDeTeto = { id: string; nome: string; gasto: number; teto: number; percentual: number }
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
  // Só na tela: a lista branca do Muse não leva este campo (campo novo nasce bloqueado).
  solucoes: Solucao[]
  barras: BarraDeTeto[]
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

// As categorias mais perto (ou acima) do teto, a mais cheia primeiro: no máximo 3, só de 80% para cima (mesma régua dos pontos de atenção).
export function barrasDeTeto(tetos: readonly LinhaDeTeto[], max = MAX_BARRAS_DE_TETO): BarraDeTeto[] {
  return tetos
    .filter((l) => l.teto > 0 && (l.gasto / l.teto) * 100 >= LIMITE_PERTO_DO_TETO)
    .map((l) => ({ id: `${l.grupo}:${l.sub ?? ''}`, nome: nomeDoTeto(l), gasto: l.gasto, teto: l.teto, percentual: Math.round((l.gasto / l.teto) * 100) }))
    .sort((a, b) => b.percentual - a.percentual || a.nome.localeCompare(b.nome, 'pt-BR'))
    .slice(0, max)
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

// ---- soluções ----

const nomeDoMesPorExtenso = (mes: string) => nomeDoMes(mes)

// Por que o mês está negativo: até 3 causas, a maior primeiro. Só entra com a sobra negativa e o caixa conhecido.
export function causaDoMesNegativo(e: Pick<EntradaDaAnalise, 'hoje' | 'sobraDoMes' | 'caixa' | 'entrouNoMesAnterior'>, comparativo: readonly LinhaDoComparativo[]): Solucao | null {
  if (e.sobraDoMes === null || e.sobraDoMes >= 0 || !e.caixa) return null
  const { mes, mesAnterior } = diaDaComparacao(e.hoje)
  const causas: (CausaDaSolucao & { destino: Solucao['acao']['destino']; texto: string })[] = []
  const anterior = e.entrouNoMesAnterior ?? 0
  if (anterior > 0 && e.caixa.entrou < anterior * RENDA_ATRASADA_ATE) {
    causas.push({
      rotulo: 'A renda ainda não entrou',
      detalhe: `Entrou ${formatarReais(e.caixa.entrou)} neste mês; em ${nomeDoMes(mesAnterior)} entrou ${formatarReais(anterior)} no mês todo.`,
      valor: centavos(anterior - e.caixa.entrou),
      destino: 'renda',
      texto: 'Conferir a renda do mês',
    })
  }
  const totalSaiu = e.caixa.saiu + e.caixa.fatura
  if (e.caixa.fatura > 0 && totalSaiu > 0 && e.caixa.fatura / totalSaiu >= PESO_DA_FATURA) {
    causas.push({
      rotulo: e.caixa.faturaAberta ? 'A fatura do cartão pesa' : 'A fatura do cartão já foi paga',
      detalhe: `${formatarReais(e.caixa.fatura)}, ${Math.round((e.caixa.fatura / totalSaiu) * 100)}% de tudo o que saiu${e.caixa.faturaAberta ? ' (ainda em aberto)' : ''}.`,
      valor: e.caixa.fatura,
      destino: 'cartao',
      texto: 'Ver a fatura do cartão',
    })
  }
  const subiu = comparativo.find((l) => l.diferenca >= MIN_DIFERENCA_FRASE)
  if (subiu) {
    causas.push({
      rotulo: `${subiu.grupo} subiu`,
      detalhe: `${formatarReais(subiu.atual)} agora contra ${formatarReais(subiu.anterior)} em ${nomeDoMes(mesAnterior)} no mesmo dia.`,
      valor: subiu.diferenca,
      destino: 'mes',
      texto: 'Ver onde o dinheiro foi',
    })
  }
  if (causas.length === 0) return null
  // A renda que não entrou vem primeiro (explica o mês inteiro); as outras, da maior para a menor.
  const ordenadas = [...causas].sort((x, y) => Number(y.destino === 'renda') - Number(x.destino === 'renda') || y.valor - x.valor).slice(0, 3)
  const principal = ordenadas[0]
  return {
    id: `causa:${mes}`,
    tipo: 'causa',
    urgente: true,
    titulo: `Por que faltam ${formatarReais(centavos(-e.sobraDoMes))} em ${nomeDoMesPorExtenso(mes)}`,
    valor: centavos(-e.sobraDoMes),
    causas: ordenadas.map(({ rotulo, detalhe, valor }) => ({ rotulo, detalhe, valor })),
    acao: { texto: principal.texto, destino: principal.destino },
  }
}

// Alerta antes de acontecer: no ritmo de gasto por dia até hoje, o teto passa de 100% em algum dia que ainda vem.
export function alertasDeRitmo(e: Pick<EntradaDaAnalise, 'hoje' | 'tetos'>): Solucao[] {
  const { mes, ateODia } = diaDaComparacao(e.hoje)
  if (ateODia < DIA_MINIMO_DO_RITMO) return []
  const total = diasNoMes(mes)
  return e.tetos
    .flatMap((l) => {
      if (!(l.teto > 0) || l.gasto >= l.teto || l.gasto <= 0) return []
      const porDia = l.gasto / ateODia
      const dia = Math.ceil(l.teto / porDia)
      if (dia <= ateODia || dia > total) return []
      const projecao = centavos(porDia * total)
      const nome = nomeDoTeto(l)
      const s: Solucao = {
        id: `ritmo:${l.grupo}:${l.sub ?? ''}`,
        tipo: 'ritmo',
        urgente: dia - ateODia <= RITMO_URGENTE_EM_DIAS,
        titulo: `${nome}: no ritmo atual passa do teto por volta do dia ${dia}`,
        valor: centavos(projecao - l.teto),
        causas: [{ rotulo: 'Ritmo de gasto', detalhe: `${formatarReais(l.gasto)} em ${ateODia} dias de ${formatarReais(l.teto)}. No fim do mês seriam ${formatarReais(projecao)}.`, valor: projecao }],
        acao: { texto: 'Ajustar o teto ou segurar o gasto', destino: 'orcamentos' },
      }
      return [{ s, dia }]
    })
    .sort((x, y) => x.dia - y.dia || x.s.titulo.localeCompare(y.s.titulo, 'pt-BR'))
    .slice(0, MAX_ALERTAS_DE_RITMO)
    .map((x) => x.s)
}

export function montarSolucoes(e: EntradaDaAnalise, comparativo: readonly LinhaDoComparativo[]): Solucao[] {
  const causa = causaDoMesNegativo(e, comparativo)
  return [...(causa ? [causa] : []), ...alertasDeRitmo(e)]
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
    solucoes: montarSolucoes(e, comparativo),
    barras: barrasDeTeto(e.tetos),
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
