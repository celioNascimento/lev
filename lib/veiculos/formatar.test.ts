import { describe, expect, it } from 'vitest'
import { dataBR, formatarConsumo, formatarKm, formatarQuantidade } from './formatar'

describe('formatar (veículos)', () => {
  it('data, km, consumo e quantidade em português', () => {
    expect(dataBR('2026-12-04')).toBe('04/12/2026')
    expect(formatarKm(45320)).toBe('45.320 km')
    expect(formatarConsumo(11.24, false)).toBe('11,2 km/l')
    expect(formatarConsumo(6, true)).toBe('6,0 km/kWh')
    expect(formatarQuantidade(38.5, false)).toBe('38,5 L')
    expect(formatarQuantidade(40, true)).toBe('40 kWh')
  })
})
