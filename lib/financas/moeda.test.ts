import { describe, expect, it } from 'vitest'
import { cotacaoPelaFatura } from './moeda'

const est = (cotacao: number | null) => ({ moeda: 'USD', original: 20, cotacao })

describe('cotacaoPelaFatura', () => {
  it('Faltam R$ 99,49 com a compra estimada em R$ 20,00: sobra 119,49 e a cotação sai da conta', () => {
    const r = cotacaoPelaFatura([{ descricao: 'Vercel', valor: 20, estimativa: est(null) }, { descricao: 'Outra', valor: 50 }], 99.49)
    expect(r).toEqual({ descricao: 'Vercel', moeda: 'USD', original: 20, reais: 119.49, cotacao: 5.9745 })
  })
  it('sem diferença digitada, ou com duas estimadas, não adivinha', () => {
    expect(cotacaoPelaFatura([{ descricao: 'V', valor: 20, estimativa: est(5.9) }], null)).toBeNull()
    expect(cotacaoPelaFatura([{ descricao: 'A', valor: 20, estimativa: est(5.9) }, { descricao: 'B', valor: 10, estimativa: est(5.9) }], 5)).toBeNull()
  })
  it('sem compra estimada: null', () => {
    expect(cotacaoPelaFatura([{ descricao: 'A', valor: 20 }], 5)).toBeNull()
  })
})
