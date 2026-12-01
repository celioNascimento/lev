import { describe, expect, it } from 'vitest'
import { serieDoMes, serieFutura, serieSemana } from './serie-saldo'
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
    expect(serieFutura('2026-12', { inicial: 1000, previsto: 1500 })).toMatchObject({ diasNoMes: 31, reais: [], previstos: [{ dia: 0, saldo: 1000 }, { dia: 31, saldo: 1500 }], marcar: 'extremos' })
  })
})

describe('serieSemana', () => {
  // Saldo de hoje (30/11): 1000; saiu 200 no dia 28 e entrou 500 no dia 26.
  const semana = [
    tx({ valor: 500, tipo: 'CREDIT', data: '2026-11-26T15:00:00Z', categoria: 'Salary' }),
    tx({ valor: -200, data: '2026-11-28T15:00:00Z' }),
    tx({ valor: -50, data: '2026-11-10T15:00:00Z' }),
  ]

  it('sete pontos, um por dia, do 7º dia atrás até hoje; hoje vale o saldo de hoje', () => {
    const s = serieSemana({ transacoes: semana, saldoAtual: 1000, hoje: '2026-11-30' })
    expect(s.reais).toHaveLength(7)
    expect(s.eixo?.map((e) => e.texto)).toEqual(['24/11', '25/11', '26/11', '27/11', '28/11', '29/11', '30/11'])
    expect(s.reais.map((p) => p.saldo)).toEqual([700, 700, 1200, 1200, 1000, 1000, 1000])
    expect(s.reais[6].saldo).toBe(1000)
    expect(s.previstos).toEqual([])
    expect(s.marcar).toBe('todos')
  })

  it('o saldo de cada dia é o de hoje menos o que se movimentou depois dele', () => {
    const s = serieSemana({ transacoes: semana, saldoAtual: 1000, hoje: '2026-11-30' })
    // fim do dia 27: 1000 − (−200 do dia 28) = 1200; fim do dia 25: 1200 − 500 = 700
    expect(s.reais[3].saldo).toBe(1200)
    expect(s.reais[1].saldo).toBe(700)
  })

  it('atravessa a virada do mês', () => {
    const s = serieSemana({ transacoes: [], saldoAtual: 100, hoje: '2026-12-01' })
    expect(s.eixo?.map((e) => e.texto)).toEqual(['25/11', '26/11', '27/11', '28/11', '29/11', '30/11', '01/12'])
  })

  it('cartão não entra no saldo das contas', () => {
    const s = serieSemana({ transacoes: [tx({ contaTipo: 'CREDIT', valor: 300, data: '2026-11-29T15:00:00Z' })], saldoAtual: 1000, hoje: '2026-11-30' })
    expect(new Set(s.reais.map((p) => p.saldo))).toEqual(new Set([1000]))
  })
})
