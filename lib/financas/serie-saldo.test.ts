import { describe, expect, it } from 'vitest'
import { serieDoMes, serieFutura } from './serie-saldo'
import { saldosDoMes } from './saldos'
import type { TransacaoBruta } from './tipos'

let n = 0
const tx = (o: Partial<TransacaoBruta>): TransacaoBruta => ({ id: `s${n++}`, descricao: 'X', valor: -10, tipo: 'DEBIT', data: '2026-10-10T15:00:00Z', categoria: 'Groceries', contaTipo: 'BANK', ...o })

// Saldo de hoje (30/11): 1000. Em novembro entrou 500 (dia 5) e saiu 200 (dia 20); em outubro saiu 100 (dia 10).
const dados = [
  tx({ valor: 500, tipo: 'CREDIT', data: '2026-11-05T15:00:00Z', categoria: 'Salary' }),
  tx({ valor: -200, data: '2026-11-20T15:00:00Z' }),
  tx({ valor: -100, data: '2026-10-10T15:00:00Z' }),
]

describe('serieDoMes', () => {
  it('mês passado: do saldo inicial ao saldo do fim, dia a dia, tudo linha cheia', () => {
    const s = serieDoMes({ transacoes: dados, saldoAtual: 1000, mes: '2026-10', mesAtual: '2026-11', hoje: '2026-11-30', previsto: null })
    expect(s.diasNoMes).toBe(31)
    expect(s.reais).toHaveLength(32)
    expect(s.reais[0]).toEqual({ dia: 0, saldo: 800 }) // 1000 − (500 − 200 − 100): saldo de hoje menos o que se movimentou de outubro em diante
    expect(s.reais[9].saldo).toBe(800)
    expect(s.reais[10].saldo).toBe(700)
    expect(s.previstos).toEqual([])
  })

  it('bate com os saldos do topo: o começo é o saldo inicial e o fim é o saldo no fim do mês', () => {
    for (const mes of ['2026-10', '2026-11']) {
      const topo = saldosDoMes({ transacoes: dados, saldoAtual: 1000, mes, mesAtual: '2026-11', faturaAPagar: 0 })
      const s = serieDoMes({ transacoes: dados, saldoAtual: 1000, mes, mesAtual: '2026-11', hoje: '2026-11-30', previsto: topo.previsto })
      expect(s.reais[0].saldo).toBe(topo.inicial)
      expect(s.reais[s.reais.length - 1].saldo).toBe(topo.atual)
    }
  })

  it('mês em andamento: linha cheia até hoje e tracejada até o previsto do fim do mês', () => {
    const s = serieDoMes({ transacoes: dados, saldoAtual: 1000, mes: '2026-11', mesAtual: '2026-11', hoje: '2026-11-22', previsto: 900 })
    expect(s.reais).toHaveLength(23) // dia 0 e dias 1 a 22
    expect(s.reais[4].saldo).toBe(1000 - 500 + 200 + 0) // fim do dia 4, antes do salário: tira entrada, devolve o gasto
    expect(s.previstos).toEqual([s.reais[22], { dia: 30, saldo: 900 }])
  })

  it('sem previsto, ou no último dia do mês, não há linha tracejada', () => {
    expect(serieDoMes({ transacoes: dados, saldoAtual: 1000, mes: '2026-11', mesAtual: '2026-11', hoje: '2026-11-22', previsto: null }).previstos).toEqual([])
    expect(serieDoMes({ transacoes: dados, saldoAtual: 1000, mes: '2026-11', mesAtual: '2026-11', hoje: '2026-11-30', previsto: 900 }).previstos).toEqual([])
  })

  it('cartão e movimentação de outro mês não mexem no meio do caminho do mês pedido', () => {
    const comCartao = [...dados, tx({ contaTipo: 'CREDIT', valor: 300, data: '2026-11-12T15:00:00Z' })]
    const a = serieDoMes({ transacoes: dados, saldoAtual: 1000, mes: '2026-11', mesAtual: '2026-11', hoje: '2026-11-30', previsto: null })
    const b = serieDoMes({ transacoes: comCartao, saldoAtual: 1000, mes: '2026-11', mesAtual: '2026-11', hoje: '2026-11-30', previsto: null })
    expect(b.reais).toEqual(a.reais)
  })
})

describe('serieFutura', () => {
  it('é uma linha tracejada do saldo inicial ao previsto, sem parte real', () => {
    expect(serieFutura('2026-12', { inicial: 1000, previsto: 1500 })).toEqual({ diasNoMes: 31, reais: [], previstos: [{ dia: 0, saldo: 1000 }, { dia: 31, saldo: 1500 }] })
  })
})
