import { describe, expect, it } from 'vitest'
import { contarComprasPorCategoria, contarEntradasPorCategoria } from './categorias-uso'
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

describe('contarEntradasPorCategoria', () => {
  it('conta as entradas por categoria de renda, inclusive "Sem categoria", e ignora gastos', () => {
    const m = contarEntradasPorCategoria(
      [
        tx('a', { valor: 3000, tipo: 'CREDIT', categoria: 'Transfers', descricao: 'EMPRESA X' }),
        tx('b', { valor: 2, tipo: 'CREDIT', categoria: 'Proceeds interests and dividends' }),
        tx('c', { valor: 5, tipo: 'CREDIT', categoria: 'Transfers', descricao: 'PIX' }),
        tx('d'),
      ],
      [{ grupo: 'Salário', contem: 'empresa x', natureza: 'renda' }],
    )
    expect(m.get('Salário')).toBe(1)
    expect(m.get('Rendimentos')).toBe(1)
    expect(m.get('Sem categoria')).toBe(1)
    expect(m.size).toBe(3)
  })
})
