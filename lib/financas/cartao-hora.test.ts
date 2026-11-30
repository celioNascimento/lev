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
