import { chaveCotacao, diasParaCotar, estimarEmReais, type Cotacoes } from '@/lib/financas/moeda'
import type { TransacaoBruta } from '@/lib/financas/tipos'

export type ObterCotacao = (moeda: string, dia: string) => Promise<number | null>

// Só o dólar (PTAX). O módulo com cache só é carregado quando existe compra estrangeira para cotar.
async function cotacaoPadrao(moeda: string, dia: string): Promise<number | null> {
  if (moeda !== 'USD') return null
  const { cotacaoDolarDoDia } = await import('./cotacao-cache')
  return cotacaoDolarDoDia(dia)
}

// Compra em moeda estrangeira sem valor em reais ganha a estimativa do dia. Falha ao buscar a cotação não derruba nada:
// a compra fica "sem cotação" (valor 0, fora das somas). Sem compra estrangeira, devolve a mesma lista sem tocar na rede.
export async function comEstimativas(transacoes: TransacaoBruta[], obter: ObterCotacao = cotacaoPadrao): Promise<TransacaoBruta[]> {
  const pedidos = diasParaCotar(transacoes)
  if (pedidos.length === 0) return transacoes
  const achadas = await Promise.all(
    pedidos.map(async (p): Promise<[string, number] | null> => {
      try {
        const valor = await obter(p.moeda, p.dia)
        return valor !== null && valor > 0 ? [chaveCotacao(p.moeda, p.dia), valor] : null
      } catch {
        return null
      }
    }),
  )
  const cotacoes: Cotacoes = Object.fromEntries(achadas.filter((x): x is [string, number] => x !== null))
  return estimarEmReais(transacoes, cotacoes)
}
