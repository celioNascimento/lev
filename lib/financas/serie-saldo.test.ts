import { describe, expect, it } from 'vitest'
import { serieDoMes, serieFutura, serieSemana } from './serie-saldo'
import { saldosDoMes } from './saldos'
import type { TransacaoBruta } from './tipos'

let n = 0
// 15:00Z = meio-dia no fuso da casa (UTC-3).
const tx = (o: Partial<TransacaoBruta>): TransacaoBruta => ({ id: `s${n++}`, descricao: 'X', valor: -10, tipo: 'DEBIT', data: '2026-10-10T15:00:00Z', categoria: 'Groceries', contaTipo: 'BANK', ...o })

// Saldo de hoje (30/11): 1000. Em novembro entrou 500 (dia 5) e saiu 200 (dia 20); em outubro saiu 100 (dia 10).
const dados = [
  tx({ valor: 500, tipo: 'CREDIT', data: '2026-11-05T15:00:00Z', categoria: 'Salary' }),
  tx({ valor: -200, data: '2026-11-20T15:00:00Z' }),
  tx({ valor: -100, data: '2026-10-10T15:00:00Z' }),
]

describe('serieDoMes (mês fechado)', () => {
  it('do saldo do começo ao saldo do fim, com um ponto por movimentação (saldo logo depois dela)', () => {
    const s = serieDoMes({ transacoes: dados, saldoAtual: 1000, mes: '2026-10' })
    expect(s.diasNoMes).toBe(31)
    // 1000 − (500 − 200 − 100) = 800 no começo; o gasto do dia 10 ao meio-dia (x = 9,5) leva a 700; sem mais movimento até o fim do mês
    expect(s.reais).toEqual([{ dia: 0, saldo: 800 }, { dia: 9.5, saldo: 700 }, { dia: 31, saldo: 700 }])
    expect(s.previstos).toEqual([])
    expect(s.marcar).toBe('extremos')
  })

  it('luz hoje e condomínio amanhã são dois pontos, cada um com o saldo daquele momento', () => {
    const luz = tx({ valor: -150, data: '2026-11-10T13:00:00Z' }) // 10h
    const condominio = tx({ valor: -300, data: '2026-11-11T13:00:00Z' })
    const s = serieDoMes({ transacoes: [luz, condominio], saldoAtual: 550, mes: '2026-11' })
    expect(s.reais.map((p) => p.saldo)).toEqual([1000, 850, 550, 550])
    expect(s.reais[1].dia).toBeCloseTo(9 + 10 / 24, 5)
    expect(s.reais[2].dia).toBeCloseTo(10 + 10 / 24, 5)
  })

  it('movimentações no mesmo instante viram um ponto só, com o saldo depois da última', () => {
    const a = tx({ valor: -100, data: '2026-11-10T13:00:00Z' })
    const b = tx({ valor: -50, data: '2026-11-10T13:00:00Z' })
    const s = serieDoMes({ transacoes: [a, b], saldoAtual: 850, mes: '2026-11' })
    expect(s.reais.map((p) => p.saldo)).toEqual([1000, 850, 850])
  })

  it('bate com os saldos do topo: o começo é o saldo inicial e o fim é o saldo no fim do mês', () => {
    for (const mes of ['2026-10', '2026-11']) {
      const topo = saldosDoMes({ transacoes: dados, saldoAtual: 1000, mes, mesAtual: '2026-12', faturaAPagar: 0 })
      const s = serieDoMes({ transacoes: dados, saldoAtual: 1000, mes })
      expect(s.reais[0].saldo).toBe(topo.inicial)
      expect(s.reais[s.reais.length - 1].saldo).toBe(topo.atual)
    }
  })

  it('cartão e movimentação de outro mês não aparecem como pontos do mês pedido', () => {
    const comCartao = [...dados, tx({ contaTipo: 'CREDIT', valor: 300, data: '2026-11-12T15:00:00Z' })]
    const a = serieDoMes({ transacoes: dados, saldoAtual: 1000, mes: '2026-11' })
    const b = serieDoMes({ transacoes: comCartao, saldoAtual: 1000, mes: '2026-11' })
    expect(b.reais).toEqual(a.reais)
    expect(a.reais).toHaveLength(4) // começo, salário, gasto e fim; o gasto de outubro não entra
  })
})

describe('serieFutura', () => {
  it('é uma linha tracejada do saldo inicial ao previsto, sem parte real', () => {
    expect(serieFutura('2026-12', { inicial: 1000, previsto: 1500 })).toMatchObject({ diasNoMes: 31, reais: [], previstos: [{ dia: 0, saldo: 1000 }, { dia: 31, saldo: 1500 }], marcar: 'extremos' })
  })
})

describe('serieSemana', () => {
  // Saldo de hoje (30/11): 1000; entrou 500 no dia 26 e saiu 200 no dia 28, ambos ao meio-dia.
  const semana = [
    tx({ valor: 500, tipo: 'CREDIT', data: '2026-11-26T15:00:00Z', categoria: 'Salary' }),
    tx({ valor: -200, data: '2026-11-28T15:00:00Z' }),
    tx({ valor: -50, data: '2026-11-10T15:00:00Z' }),
  ]
  const AGORA = '2026-11-30T18:00:00Z' // 15h

  it('começa no saldo do começo da janela, tem um ponto por movimentação e termina no saldo de agora', () => {
    const s = serieSemana({ transacoes: semana, saldoAtual: 1000, hoje: '2026-11-30', agora: AGORA })
    // janela: 24/11 a 30/11. Começo: 1000 − (500 − 200) = 700; depois do salário 1200; depois do gasto 1000; agora 1000
    expect(s.reais.map((p) => p.saldo)).toEqual([700, 1200, 1000, 1000])
    expect(s.reais[1].dia).toBeCloseTo(2.5, 5) // 26/11 12h: dois dias e meio depois de 24/11 0h
    expect(s.reais[2].dia).toBeCloseTo(4.5, 5)
    expect(s.reais[3].dia).toBeCloseTo(6 + 15 / 24, 5) // agora: 30/11 15h
    expect(s.diasNoMes).toBeCloseTo(6 + 15 / 24, 5)
    expect(s.eixo?.map((e) => e.texto)).toEqual(['24/11', '25/11', '26/11', '27/11', '28/11', '29/11', '30/11'])
    expect(s.previstos).toEqual([])
    expect(s.marcar).toBe('todos')
  })

  it('movimentação de antes da janela não vira ponto', () => {
    const s = serieSemana({ transacoes: semana, saldoAtual: 1000, hoje: '2026-11-30', agora: AGORA })
    expect(s.reais).toHaveLength(4)
  })

  it('sem movimentação, a linha é reta do começo até agora', () => {
    const s = serieSemana({ transacoes: [], saldoAtual: 100, hoje: '2026-11-30', agora: AGORA })
    expect(s.reais.map((p) => p.saldo)).toEqual([100, 100])
  })

  it('atravessa a virada do mês', () => {
    const s = serieSemana({ transacoes: [], saldoAtual: 100, hoje: '2026-12-01', agora: '2026-12-01T15:00:00Z' })
    expect(s.eixo?.map((e) => e.texto)).toEqual(['25/11', '26/11', '27/11', '28/11', '29/11', '30/11', '01/12'])
  })

  it('cartão não entra no saldo das contas', () => {
    const s = serieSemana({ transacoes: [tx({ contaTipo: 'CREDIT', valor: 300, data: '2026-11-29T15:00:00Z' })], saldoAtual: 1000, hoje: '2026-11-30', agora: AGORA })
    expect(new Set(s.reais.map((p) => p.saldo))).toEqual(new Set([1000]))
  })

  it('lançamento à mão vale o meio-dia', () => {
    const s = serieSemana({ transacoes: [tx({ valor: -100, manual: true, data: '2026-11-28T03:00:00Z' })], saldoAtual: 900, hoje: '2026-11-30', agora: AGORA })
    expect(s.reais[1].dia).toBeCloseTo(4.5, 5)
  })
})
