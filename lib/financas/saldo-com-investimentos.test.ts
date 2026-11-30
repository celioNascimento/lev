import { describe, expect, it } from 'vitest'
import { comInvestimentos, historicoDesde, investidoEm, primeiroMesComInvestimentos } from './saldo-com-investimentos'
import type { SaldosDoMes } from './saldos'
import type { SerieSaldo } from './serie-saldo'

const retrato = (dia: string, saldo: number, valorAplicado: number | null = null) => ({ dia, saldo, valorAplicado })

describe('investidoEm', () => {
  const dias = [{ dia: '2026-11-28', saldo: 1000 }, { dia: '2026-11-30', saldo: 1100 }]

  it('usa o último retrato até o dia pedido (dia sem retrato herda o anterior)', () => {
    expect(investidoEm(dias, '2026-11-28')).toBe(1000)
    expect(investidoEm(dias, '2026-11-29')).toBe(1000)
    expect(investidoEm(dias, '2026-12-05')).toBe(1100)
  })

  it('antes do primeiro retrato não há histórico', () => {
    expect(investidoEm(dias, '2026-11-27')).toBeNull()
    expect(investidoEm([], '2026-11-27')).toBeNull()
  })
})

describe('historicoDesde', () => {
  it('é o dia do primeiro retrato, ou null sem nenhum', () => {
    expect(historicoDesde([retrato('2026-11-30', 1), retrato('2026-11-28', 2)])).toBe('2026-11-28')
    expect(historicoDesde([])).toBeNull()
  })
})

describe('primeiroMesComInvestimentos', () => {
  it('é o mês seguinte ao do primeiro retrato (precisa de retrato até o fim do mês anterior)', () => {
    expect(primeiroMesComInvestimentos('2026-11-29')).toBe('2026-12')
    expect(primeiroMesComInvestimentos('2026-12-01')).toBe('2027-01')
    expect(primeiroMesComInvestimentos('2026-12-31')).toBe('2027-01')
    expect(primeiroMesComInvestimentos(null)).toBeNull()
  })
})

describe('comInvestimentos', () => {
  // Dezembro com o saldo das contas parado em 500 até o dia 3 e 800 depois; 31 dias.
  const serie: SerieSaldo = { diasNoMes: 31, reais: [{ dia: 0, saldo: 500 }, { dia: 1, saldo: 500 }, { dia: 2, saldo: 500 }, { dia: 3, saldo: 800 }], previstos: [{ dia: 3, saldo: 800 }, { dia: 31, saldo: 650 }] }
  const saldos: SaldosDoMes = { inicial: 500, atual: 800, previsto: 650, noFimDoMes: false }
  // Retratos: 30/11 (dia anterior ao começo de dezembro) 10.000; 02/12 10.050; 03/12 10.100 (duas aplicações somadas por dia).
  const retratos = [retrato('2026-11-30', 6000, 5000), retrato('2026-11-30', 4000), retrato('2026-12-02', 10050), retrato('2026-12-03', 10100)]

  it('soma o que estava investido em cada dia: o ponto 0 usa o retrato do último dia do mês anterior', () => {
    const r = comInvestimentos({ serie, saldos, mes: '2026-12', retratos })!
    expect(r.serie.reais.map((p) => p.saldo)).toEqual([10500, 10500, 10550, 10900])
    expect(r.serie.reais.map((p) => p.dia)).toEqual([0, 1, 2, 3])
  })

  it('os saldos do topo seguem: inicial com o investido do começo, atual e previsto com o investido de hoje (sem prever rendimento)', () => {
    const r = comInvestimentos({ serie, saldos, mes: '2026-12', retratos })!
    expect(r.saldos).toEqual({ inicial: 10500, atual: 10900, previsto: 10750, noFimDoMes: false })
    expect(r.serie.previstos).toEqual([{ dia: 3, saldo: 10900 }, { dia: 31, saldo: 10750 }])
  })

  it('a série com investimentos termina nos mesmos números do topo', () => {
    const r = comInvestimentos({ serie, saldos, mes: '2026-12', retratos })!
    expect(r.serie.reais[0].saldo).toBe(r.saldos.inicial)
    expect(r.serie.reais[r.serie.reais.length - 1].saldo).toBe(r.saldos.atual)
    expect(r.serie.previstos[r.serie.previstos.length - 1].saldo).toBe(r.saldos.previsto)
  })

  it('mês que já acabou: sem previsto, e o fim usa o retrato do último dia do mês', () => {
    const fechada: SerieSaldo = { diasNoMes: 30, reais: [{ dia: 0, saldo: 100 }, { dia: 30, saldo: 200 }], previstos: [] }
    const r = comInvestimentos({ serie: fechada, saldos: { inicial: 100, atual: 200, previsto: null, noFimDoMes: true }, mes: '2026-12', retratos: [retrato('2026-11-30', 1000), retrato('2026-12-30', 1200)] })!
    expect(r.saldos).toEqual({ inicial: 1100, atual: 1400, previsto: null, noFimDoMes: true })
    expect(r.serie.previstos).toEqual([])
  })

  it('sem retrato até o começo do mês (histórico começou depois), não há versão com investimentos', () => {
    expect(comInvestimentos({ serie, saldos, mes: '2026-12', retratos: [retrato('2026-12-02', 10050)] })).toBeNull()
    expect(comInvestimentos({ serie, saldos, mes: '2026-12', retratos: [] })).toBeNull()
  })

  it('mês futuro (série sem pontos reais) não tem versão com investimentos', () => {
    const futura: SerieSaldo = { diasNoMes: 31, reais: [], previstos: [{ dia: 0, saldo: 1 }, { dia: 31, saldo: 2 }] }
    expect(comInvestimentos({ serie: futura, saldos: { inicial: 1, atual: 2, previsto: 2, noFimDoMes: false }, mes: '2027-01', retratos })).toBeNull()
  })

  it('arredonda em centavos', () => {
    const r = comInvestimentos({ serie: { diasNoMes: 30, reais: [{ dia: 0, saldo: 0.1 }, { dia: 1, saldo: 0.2 }], previstos: [] }, saldos: { inicial: 0.1, atual: 0.2, previsto: null, noFimDoMes: true }, mes: '2026-12', retratos: [retrato('2026-11-30', 0.2)] })!
    expect(r.serie.reais.map((p) => p.saldo)).toEqual([0.3, 0.4])
  })

  it('janeiro olha o último dia de dezembro', () => {
    const r = comInvestimentos({ serie: { diasNoMes: 31, reais: [{ dia: 0, saldo: 10 }, { dia: 1, saldo: 10 }], previstos: [] }, saldos: { inicial: 10, atual: 10, previsto: null, noFimDoMes: true }, mes: '2027-01', retratos: [retrato('2026-12-31', 90)] })!
    expect(r.saldos.inicial).toBe(100)
  })
})
