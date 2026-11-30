import { diaLocal } from './classificar'
import type { TransacaoBruta } from './tipos'

// Compra em moeda estrangeira que o banco ainda não converteu (ex.: Vercel US$ 20,00 pendente). Funções puras.
// Só o dólar tem cotação por enquanto; outra moeda fica "sem cotação" (valor 0, fora das somas) até o banco informar.

export type Cotacoes = Record<string, number> // chave `${moeda}:${AAAA-MM-DD}` -> reais por unidade

export const chaveCotacao = (moeda: string, dia: string) => `${moeda}:${dia}`

export const emMoedaEstrangeira = (t: Pick<TransacaoBruta, 'moeda'>): boolean => Boolean(t.moeda) && t.moeda !== 'BRL'

// "US$ 20,00": o valor original de uma compra em moeda estrangeira, para mostrar ao lado do estimado.
export function rotuloOriginal(e: { moeda: string; original: number }): string {
  return `${e.moeda === 'USD' ? 'US$' : e.moeda} ${e.original.toFixed(2).replace('.', ',')}`
}

const centavos = (n: number) => Math.round(n * 100) / 100

// Pares moeda + dia que precisam de cotação, sem repetir.
export function diasParaCotar(transacoes: Pick<TransacaoBruta, 'moeda' | 'data'>[]): { moeda: string; dia: string }[] {
  const vistos = new Map<string, { moeda: string; dia: string }>()
  for (const t of transacoes) {
    if (!emMoedaEstrangeira(t)) continue
    const dia = diaLocal(t.data)
    vistos.set(chaveCotacao(t.moeda as string, dia), { moeda: t.moeda as string, dia })
  }
  return [...vistos.values()]
}

// Troca o valor da compra estrangeira pela estimativa em reais. Sem cotação do dia: valor 0 (fora da soma) e `cotacao: null`.
export function estimarEmReais(transacoes: TransacaoBruta[], cotacoes: Cotacoes): TransacaoBruta[] {
  return transacoes.map((t) => {
    if (!emMoedaEstrangeira(t)) return t
    const moeda = t.moeda as string
    const cotacao = cotacoes[chaveCotacao(moeda, diaLocal(t.data))] ?? null
    const original = Math.abs(t.valor)
    const sinal = t.valor < 0 ? -1 : 1
    return { ...t, valor: cotacao === null ? 0 : sinal * centavos(original * cotacao), estimativa: { moeda, original, cotacao } }
  })
}

// Com o total do app digitado, o que sobra da conta é o valor em reais da compra em dólar (e dá a cotação que o banco usou).
// Só quando há UMA compra estimada na fatura: com mais de uma não dá para dividir a diferença entre elas.
export type CotacaoPelaFatura = { descricao: string; moeda: string; original: number; reais: number; cotacao: number }

export function cotacaoPelaFatura(itens: { descricao: string; valor: number; estimativa?: { moeda: string; original: number; cotacao: number | null } | null }[], diferenca: number | null): CotacaoPelaFatura | null {
  if (diferenca === null) return null
  const estimadas = itens.filter((i) => i.estimativa)
  if (estimadas.length !== 1) return null
  const [i] = estimadas
  const e = i.estimativa as { moeda: string; original: number }
  const reais = centavos(i.valor + diferenca)
  if (e.original <= 0 || reais <= 0) return null
  return { descricao: i.descricao, moeda: e.moeda, original: e.original, reais, cotacao: Math.round((reais / e.original) * 10000) / 10000 }
}
