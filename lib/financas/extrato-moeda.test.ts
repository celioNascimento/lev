import { describe, expect, it } from 'vitest'
import { montarExtrato } from './extrato'
import type { TransacaoBruta } from './tipos'

const tx = (o: Partial<TransacaoBruta>): TransacaoBruta => ({ id: 'x', descricao: 'Loja Dólar', valor: -119, tipo: 'DEBIT', data: '2026-11-05T15:00:00Z', categoria: 'Shopping', contaTipo: 'BANK', ...o })

describe('montarExtrato: compra em dólar estimada', () => {
  it('a linha traz o valor original; a comum não', () => {
    const e = montarExtrato([tx({ id: 'v', estimativa: { moeda: 'USD', original: 20, cotacao: 5.95 } }), tx({ id: 'n', descricao: 'Mercado', valor: -10 })], '2026-11', null)
    const linhas = e.dias.flatMap((d) => d.linhas)
    expect(linhas.find((l) => l.id === 'v')?.estimada).toBe('US$ 20,00')
    expect(linhas.find((l) => l.id === 'n')?.estimada).toBeUndefined()
  })
})
