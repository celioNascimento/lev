import { describe, expect, it, vi } from 'vitest'
import type { TransacaoBruta } from '@/lib/financas/tipos'
import { comEstimativas } from './cotacoes'

const base = { descricao: 'Vercel', tipo: 'DEBIT', categoria: null, contaTipo: 'CREDIT', parcela: null, faturaMes: null, faturaAjustada: false, nota: null, manual: false, interna: false, renda: false, mesFatura: null, cartaoPago: null } as const
const t = (o: Partial<TransacaoBruta>): TransacaoBruta => ({ ...base, id: 'x', valor: -20, data: '2026-11-26T15:00:00+00:00', ...o }) as TransacaoBruta

describe('comEstimativas', () => {
  it('sem compra estrangeira devolve a mesma lista e não toca na rede', async () => {
    const obter = vi.fn()
    const lista = [t({ valor: -10 })]
    expect(await comEstimativas(lista, obter)).toBe(lista)
    expect(obter).not.toHaveBeenCalled()
  })
  it('US$ 20,00 x cotação 5,95 -> R$ 119,00 estimado, marcado e com sinal de gasto', async () => {
    const [r] = await comEstimativas([t({ moeda: 'USD' })], async () => 5.95)
    expect(r.valor).toBe(-119)
    expect(r.estimativa).toEqual({ moeda: 'USD', original: 20, cotacao: 5.95 })
  })
  it('pede uma cotação por moeda e dia (sem repetir)', async () => {
    const obter = vi.fn(async () => 6)
    await comEstimativas([t({ id: 'a', moeda: 'USD' }), t({ id: 'b', moeda: 'USD', valor: -5 })], obter)
    expect(obter).toHaveBeenCalledTimes(1)
  })
  it('sem cotação ou falha de rede: valor 0 (fora da soma) e cotacao null', async () => {
    for (const obter of [async () => null, async (): Promise<number | null> => { throw new Error('rede') }]) {
      const [r] = await comEstimativas([t({ moeda: 'USD' })], obter)
      expect(r.valor).toBe(0)
      expect(r.estimativa).toEqual({ moeda: 'USD', original: 20, cotacao: null })
    }
  })
  it('compra em reais fica intacta no meio das estrangeiras', async () => {
    const reais = t({ id: 'r', valor: -33.3 })
    const r = await comEstimativas([reais, t({ moeda: 'USD' })], async () => 6)
    expect(r[0]).toBe(reais)
  })
})
