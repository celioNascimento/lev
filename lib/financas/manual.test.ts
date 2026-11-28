import { describe, expect, it } from 'vitest'
import { dataParaISO, saldoManual, validarDataLancamento, validarDescricaoLancamento, validarNomeConta, validarSaldoInicial, validarTipoLancamento, valorGravado } from './manual'
import { fluxoNormalizado } from './classificar'

describe('valorGravado', () => {
  it('conta corrente: gasto negativo, entrada positiva', () => {
    expect(valorGravado('BANK', 'gasto', 12.5)).toEqual({ valor: -12.5, tipo: 'DEBIT' })
    expect(valorGravado('BANK', 'entrada', 50)).toEqual({ valor: 50, tipo: 'CREDIT' })
  })
  it('cartão: compra positiva, estorno negativo', () => {
    expect(valorGravado('CREDIT', 'gasto', 30)).toEqual({ valor: 30, tipo: 'DEBIT' })
    expect(valorGravado('CREDIT', 'entrada', 30)).toEqual({ valor: -30, tipo: 'CREDIT' })
  })
  it('o fluxo normalizado do app fica com o sentido certo (negativo = saiu)', () => {
    for (const conta of ['BANK', 'CREDIT'] as const) {
      expect(fluxoNormalizado({ ...valorGravado(conta, 'gasto', 10), contaTipo: conta })).toBe(-10)
      expect(fluxoNormalizado({ ...valorGravado(conta, 'entrada', 10), contaTipo: conta })).toBe(10)
    }
  })
})

describe('validações', () => {
  it('nome da conta', () => {
    expect(validarNomeConta('  Carteira  ')).toEqual({ ok: true, valor: 'Carteira' })
    expect(validarNomeConta('a').ok).toBe(false)
    expect(validarNomeConta('x'.repeat(31)).ok).toBe(false)
    expect(validarNomeConta(7).ok).toBe(false)
  })
  it('saldo inicial aceita vazio, zero, negativo e formato brasileiro', () => {
    expect(validarSaldoInicial('')).toEqual({ ok: true, valor: 0 })
    expect(validarSaldoInicial(undefined)).toEqual({ ok: true, valor: 0 })
    expect(validarSaldoInicial('1.250,40')).toEqual({ ok: true, valor: 1250.4 })
    expect(validarSaldoInicial('-30')).toEqual({ ok: true, valor: -30 })
    expect(validarSaldoInicial('abc').ok).toBe(false)
    expect(validarSaldoInicial(1e9).ok).toBe(false)
  })
  it('tipo do lançamento', () => {
    expect(validarTipoLancamento('gasto').ok).toBe(true)
    expect(validarTipoLancamento('entrada').ok).toBe(true)
    expect(validarTipoLancamento('outro').ok).toBe(false)
  })
  it('data: existe, não é futura e é a partir de 2000', () => {
    expect(validarDataLancamento('2026-11-28', '2026-11-28')).toEqual({ ok: true, valor: '2026-11-28' })
    expect(validarDataLancamento('2026-11-29', '2026-11-28').ok).toBe(false)
    expect(validarDataLancamento('2026-02-30', '2026-11-28').ok).toBe(false)
    expect(validarDataLancamento('1999-12-31', '2026-11-28').ok).toBe(false)
    expect(validarDataLancamento('28/11/2026', '2026-11-28').ok).toBe(false)
  })
  it('descrição', () => {
    expect(validarDescricaoLancamento('  Padaria   do Zé ')).toEqual({ ok: true, valor: 'Padaria do Zé' })
    expect(validarDescricaoLancamento('a').ok).toBe(false)
    expect(validarDescricaoLancamento('x'.repeat(81)).ok).toBe(false)
  })
  it('a data vira meio-dia em São Paulo', () => {
    expect(new Date(dataParaISO('2026-11-28')).toISOString()).toBe('2026-11-28T15:00:00.000Z')
  })
})

describe('saldoManual', () => {
  it('soma o saldo inicial e os lançamentos sem erro de centavos', () => {
    expect(saldoManual(100, [-12.5, 50, -0.1, -0.2])).toBe(137.2)
    expect(saldoManual(0, [])).toBe(0)
  })
})
