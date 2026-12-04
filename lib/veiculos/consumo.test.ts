import { describe, expect, it } from 'vitest'
import { calcularConsumo, ordenarAbastecimentos } from './consumo'
import type { Abastecimento } from './km'

const a = (id: string, data: string, km: number, quantidade: number, tanqueCheio = true): Abastecimento => ({ id, data, km, quantidade, tanqueCheio })

describe('calcularConsumo', () => {
  it('sem abastecimentos ou com um só tanque cheio, não há dado', () => {
    expect(calcularConsumo([])).toEqual({ medio: null, ultimo: null, trechos: 0 })
    expect(calcularConsumo([a('1', '2026-11-01', 1000, 40)])).toEqual({ medio: null, ultimo: null, trechos: 0 })
  })
  it('dois tanques cheios: km rodados ÷ litros do segundo (o do primeiro não conta)', () => {
    const c = calcularConsumo([a('1', '2026-11-01', 1000, 45), a('2', '2026-11-15', 1400, 40)])
    expect(c.medio).toBeCloseTo(10)
    expect(c.ultimo).toBeCloseTo(10)
    expect(c.trechos).toBe(1)
  })
  it('soma os parciais do meio no trecho', () => {
    const c = calcularConsumo([a('1', '2026-11-01', 1000, 45), a('2', '2026-11-08', 1200, 20, false), a('3', '2026-11-15', 1400, 20)])
    expect(c.medio).toBeCloseTo(10)
    expect(c.trechos).toBe(1)
  })
  it('ignora parciais antes do primeiro tanque cheio', () => {
    const c = calcularConsumo([a('0', '2026-10-20', 800, 10, false), a('1', '2026-11-01', 1000, 45), a('2', '2026-11-15', 1400, 40)])
    expect(c.medio).toBeCloseTo(10)
  })
  it('média é ponderada (km totais ÷ litros totais) e "último" é o trecho mais novo', () => {
    const c = calcularConsumo([a('1', '2026-11-01', 1000, 45), a('2', '2026-11-15', 1400, 40), a('3', '2026-11-30', 1700, 20)])
    expect(c.medio).toBeCloseTo(700 / 60)
    expect(c.ultimo).toBeCloseTo(15)
    expect(c.trechos).toBe(2)
  })
  it('não depende da ordem em que chegam', () => {
    const c = calcularConsumo([a('3', '2026-11-30', 1700, 20), a('1', '2026-11-01', 1000, 45), a('2', '2026-11-15', 1400, 40)])
    expect(c.trechos).toBe(2)
    expect(c.ultimo).toBeCloseTo(15)
  })
  it('trecho sem km rodado não entra na conta', () => {
    const c = calcularConsumo([a('1', '2026-11-01', 1000, 45), a('2', '2026-11-02', 1000, 5)])
    expect(c.medio).toBeNull()
  })
  it('só parciais depois do tanque cheio: sem dado', () => {
    expect(calcularConsumo([a('1', '2026-11-01', 1000, 45), a('2', '2026-11-08', 1200, 20, false)]).medio).toBeNull()
  })
})

describe('ordenarAbastecimentos', () => {
  it('ordena por data e, no mesmo dia, pelo km', () => {
    const l = ordenarAbastecimentos([a('b', '2026-11-02', 1500, 1), a('c', '2026-11-01', 1100, 1), a('d', '2026-11-01', 1000, 1)])
    expect(l.map((x) => x.id)).toEqual(['d', 'c', 'b'])
  })
})
