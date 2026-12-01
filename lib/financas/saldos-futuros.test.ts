import { describe, expect, it } from 'vitest'
import type { Previsao } from './previsao'
import { saldoBaseDaPrevisao, saldosFuturos } from './saldos-futuros'

const prev = (mes: string, sobra: number | null): Previsao => ({
  mes, parcelas: [], totalParcelas: 0, totalReais: 0, totalProjetos: 0, projetos: [], totalMedia: 0, saiDaConta: 0, fatura: 0, gastoPrevisto: 0, renda: sobra === null ? null : 0, sobraPrevista: sobra, porGrupo: [], mesesNaMedia: [],
})

describe('saldoBaseDaPrevisao', () => {
  it('desconta a fatura em aberto quando ela vence neste mês', () => {
    expect(saldoBaseDaPrevisao(5000, 1200, '2026-11', '2026-11')).toBe(3800)
  })
  it('não desconta quando a fatura vence no mês seguinte (ela já está na previsão dele)', () => {
    expect(saldoBaseDaPrevisao(5000, 1200, '2026-12', '2026-11')).toBe(5000)
  })
  it('fatura negativa não aumenta o saldo', () => {
    expect(saldoBaseDaPrevisao(5000, -50, '2026-11', '2026-11')).toBe(5000)
  })
})

describe('saldosFuturos', () => {
  it('o mês seguinte começa no saldo base e termina somando o que deve sobrar', () => {
    expect(saldosFuturos(1000, [prev('2026-12', 300)])).toEqual({ inicial: 1000, previsto: 1300 })
  })
  it('encadeia: o inicial de um mês é o previsto do anterior', () => {
    expect(saldosFuturos(1000, [prev('2026-12', 300), prev('2027-01', -500)])).toEqual({ inicial: 1300, previsto: 800 })
  })
  it('sem renda em algum mês do caminho, não estima', () => {
    expect(saldosFuturos(1000, [prev('2026-12', null), prev('2027-01', 100)])).toBeNull()
    expect(saldosFuturos(1000, [])).toBeNull()
  })
})
