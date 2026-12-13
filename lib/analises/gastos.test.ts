import { describe, expect, it } from 'vitest'
import type { TransacaoBruta } from '@/lib/financas/tipos'
import { folhasAteODia } from './gastos'

let n = 0
const t = (data: string, valor: number, o: Partial<TransacaoBruta> = {}): TransacaoBruta => ({ id: `t${++n}`, descricao: 'Compra', valor, tipo: 'DEBIT', data, categoria: 'Groceries', contaTipo: 'BANK', ...o })

describe('folhasAteODia', () => {
  const lista = [t('2026-12-02T15:00:00.000Z', -100), t('2026-12-13T15:00:00.000Z', -50), t('2026-12-14T15:00:00.000Z', -30), t('2026-11-20T15:00:00.000Z', -999)]
  it('soma só até o dia pedido, inclusive, e só do mês pedido', () => {
    expect(folhasAteODia(lista, '2026-12', 13).reduce((s, f) => s + f.total, 0)).toBe(150)
    expect(folhasAteODia(lista, '2026-12', 12).reduce((s, f) => s + f.total, 0)).toBe(100)
    expect(folhasAteODia(lista, '2026-12', 31).reduce((s, f) => s + f.total, 0)).toBe(180)
  })
  it('usa o dia do fuso de São Paulo (02h UTC ainda é o dia anterior)', () => {
    const tarde = [t('2026-12-14T02:00:00.000Z', -40)] // 13/12 23h em São Paulo
    expect(folhasAteODia(tarde, '2026-12', 13).reduce((s, f) => s + f.total, 0)).toBe(40)
    expect(folhasAteODia(tarde, '2026-12', 12)).toEqual([])
  })
  it('mês sem gasto devolve lista vazia', () => {
    expect(folhasAteODia([], '2026-12', 13)).toEqual([])
  })
})
