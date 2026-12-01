import { describe, expect, it } from 'vitest'
import { resumirInvestimentos, resumirMovimentos, tipoDoValor } from './diagnostico-pluggy-investimentos.mjs'

describe('diagnóstico do Pluggy', () => {
  it('classifica o tipo do valor', () => {
    expect([null, undefined, 3, 'a', [], [1], {}, { a: 1 }].map(tipoDoValor)).toEqual(['vazio', 'vazio', 'number', 'string', 'lista vazia', 'lista', 'objeto vazio', 'objeto'])
  })
  it('conta campos preenchidos por tipo/subtipo, sem expor valores', () => {
    const r = resumirInvestimentos([
      { type: 'EQUITY', subtype: 'STOCK', balance: 10, quantity: 2, amountOriginal: null },
      { type: 'EQUITY', subtype: 'STOCK', balance: 5, quantity: null, amountOriginal: null },
    ])
    const g = r.get('EQUITY / STOCK')
    expect(g.itens).toBe(2)
    expect(g.campos.get('balance').preenchido).toBe(2)
    expect(g.campos.get('quantity').preenchido).toBe(1)
    expect(g.campos.get('amountOriginal').preenchido).toBe(0)
    expect(JSON.stringify([...r])).not.toContain('"balance":10')
  })
  it('resume os tipos de movimento', () => {
    const r = resumirMovimentos([{ type: 'BUY', movementType: 'CREDIT', amount: 1 }, { type: 'SELL', movementType: 'DEBIT' }, { type: 'BUY', movementType: 'CREDIT' }])
    expect(r.tipos).toEqual({ BUY: 2, SELL: 1 })
    expect(r.sentidos).toEqual({ CREDIT: 2, DEBIT: 1 })
    expect(r.camposVistos).toEqual(['amount', 'movementType', 'type'])
  })
})
