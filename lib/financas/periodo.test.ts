import { describe, expect, it } from 'vitest'
import { deslocarMes, inicioBusca, mesAtual, mesValido, rotuloMes } from './periodo'

describe('periodo', () => {
  it('desloca meses atravessando o ano', () => {
    expect(deslocarMes('2026-01', -1)).toBe('2025-12')
    expect(deslocarMes('2026-12', 1)).toBe('2027-01')
    expect(deslocarMes('2026-11', -2)).toBe('2026-09')
  })
  it('valida só AAAA-MM', () => {
    expect(mesValido('2026-11')).toBe(true)
    for (const ruim of ['2026-13', '2026-1', 'abc', undefined, ['2026-11']]) expect(mesValido(ruim)).toBe(false)
  })
  it('escreve o mês em português', () => {
    expect(rotuloMes('2026-03')).toBe('março de 2026')
  })
  it('mês atual usa o fuso de São Paulo', () => {
    expect(mesAtual(Date.parse('2026-12-01T01:00:00Z'))).toBe('2026-11')
  })
  it('a busca começa um dia antes do mês para não perder a virada do fuso', () => {
    expect(inicioBusca('2026-11')).toBe('2026-10-31T00:00:00.000Z')
  })
})
