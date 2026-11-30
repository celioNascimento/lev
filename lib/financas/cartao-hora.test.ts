import { describe, expect, it } from 'vitest'
import { montarPainelCartao } from './cartao'
import type { TransacaoBruta } from './tipos'

const compra = (o: Partial<TransacaoBruta>): TransacaoBruta => ({
  id: 'c', descricao: 'LOJA', valor: 10, tipo: 'DEBIT', data: '2026-11-10T15:00:00Z', categoria: 'Shopping', contaTipo: 'CREDIT', contaId: 'nu', ...o,
})

describe('montarPainelCartao: hora', () => {
  it('a compra traz a hora local (28/11 22:16 em Brasília)', () => {
    const p = montarPainelCartao([compra({ id: 'w', data: '2026-11-29T01:16:17Z' })], '2026-11', null)
    const [c] = p.porDia.flatMap((d) => d.compras)
    expect(c.dia).toBe('2026-11-28')
    expect(c.hora).toBe('22:16')
  })
  it('compra lançada à mão fica sem hora', () => {
    const p = montarPainelCartao([compra({ id: 'm', manual: true })], '2026-11', null)
    expect(p.porDia.flatMap((d) => d.compras)[0].hora).toBeNull()
  })
})

describe('montarPainelCartao: compra em dólar estimada', () => {
  it('traz o valor original para mostrar ao lado do estimado', () => {
    const t = compra({ id: 'v', valor: 119, estimativa: { moeda: 'USD', original: 20, cotacao: 5.95 } })
    const [c] = montarPainelCartao([t], '2026-11', null).porDia.flatMap((d) => d.compras)
    expect(c.valor).toBe(119)
    expect(c.estimada).toBe('US$ 20,00')
  })
  it('compra comum não traz marca', () => {
    const [c] = montarPainelCartao([compra({ id: 'n' })], '2026-11', null).porDia.flatMap((d) => d.compras)
    expect(c.estimada).toBeUndefined()
  })
})
