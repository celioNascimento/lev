import { describe, expect, it } from 'vitest'
import { contarComprasPorCategoria } from './categorias-uso'
import type { TransacaoBruta } from './tipos'

const tx = (id: string, o: Partial<TransacaoBruta> = {}): TransacaoBruta => ({ id, descricao: 'X', valor: -10, tipo: 'DEBIT', data: '2026-11-05T15:00:00Z', categoria: 'Groceries', contaTipo: 'BANK', ...o })

describe('contarComprasPorCategoria', () => {
  it('conta só gastos, já com as categorias escolhidas pela pessoa', () => {
    const m = contarComprasPorCategoria(
      [tx('a'), tx('b'), tx('c'), tx('d', { valor: 500, tipo: 'CREDIT', categoria: 'Salary' }), tx('e', { categoria: 'Credit card payment' })],
      [{ grupo: 'Padaria', transacaoId: 'a' }],
    )
    expect(m.get('Padaria')).toBe(1)
    expect(m.get('Mercado')).toBe(2)
    expect(m.size).toBe(2)
  })
})
