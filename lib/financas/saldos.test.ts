import { describe, expect, it } from 'vitest'
import { saldosDoMes } from './saldos'
import type { TransacaoBruta } from './tipos'

const tx = (o: Partial<TransacaoBruta>): TransacaoBruta => ({ id: Math.random().toString(), descricao: 'X', valor: -10, tipo: 'DEBIT', data: '2026-11-05T15:00:00Z', categoria: 'Groceries', contaTipo: 'BANK', ...o })
const base = { mesAtual: '2026-11', faturaAPagar: 0 }

describe('saldosDoMes', () => {
  it('mês em andamento: inicial = saldo de hoje menos o que se movimentou no mês', () => {
    const t = [tx({ valor: 1000, tipo: 'CREDIT' }), tx({ valor: -300 }), tx({ valor: -50, data: '2026-10-28T15:00:00Z' })]
    const s = saldosDoMes({ ...base, transacoes: t, saldoAtual: 900, mes: '2026-11' })
    expect(s.inicial).toBe(200) // 900 − (1000 − 300)
    expect(s.atual).toBe(900)
    expect(s.noFimDoMes).toBe(false)
  })
  it('previsto = saldo de hoje menos a fatura que falta pagar, e nunca soma por fatura negativa', () => {
    expect(saldosDoMes({ ...base, transacoes: [], saldoAtual: 107.22, mes: '2026-11', faturaAPagar: 3405.96 }).previsto).toBe(-3298.74)
    expect(saldosDoMes({ ...base, transacoes: [], saldoAtual: 500, mes: '2026-11', faturaAPagar: 0 }).previsto).toBe(500)
    expect(saldosDoMes({ ...base, transacoes: [], saldoAtual: 500, mes: '2026-11', faturaAPagar: -20 }).previsto).toBe(500)
  })
  it('compras do cartão não mexem no saldo da conta; o pagamento da fatura (saída da conta) mexe', () => {
    const t = [tx({ contaTipo: 'CREDIT', valor: 400, tipo: 'DEBIT' }), tx({ descricao: 'Pagamento de fatura', valor: -300 })]
    expect(saldosDoMes({ ...base, transacoes: t, saldoAtual: 700, mes: '2026-11' }).inicial).toBe(1000)
  })
  it('mês que já acabou: saldo no fim do mês, sem previsto', () => {
    const t = [tx({ valor: -100, data: '2026-10-10T15:00:00Z' }), tx({ valor: 40, tipo: 'CREDIT', data: '2026-11-02T15:00:00Z' }), tx({ valor: -25, data: '2026-11-20T15:00:00Z' })]
    const s = saldosDoMes({ ...base, transacoes: t, saldoAtual: 300, mes: '2026-10' })
    expect(s.noFimDoMes).toBe(true)
    expect(s.previsto).toBeNull()
    expect(s.atual).toBe(285) // 300 − (40 − 25)
    expect(s.inicial).toBe(385) // 300 − (−100 + 40 − 25)
  })
  it('o dia 1º e o último dia contam no mês certo (fuso de São Paulo)', () => {
    // 01/11 01:00 em São Paulo = 04:00Z ainda é novembro; 01/11 00:30 em Brasília = 03:30Z
    const t = [tx({ valor: -10, data: '2026-11-01T03:30:00Z' }), tx({ valor: -20, data: '2026-12-01T02:00:00Z' })]
    const s = saldosDoMes({ ...base, mesAtual: '2026-12', transacoes: t, saldoAtual: 100, mes: '2026-11' })
    expect(s.atual).toBe(100) // a saída de 30/11 à noite (20) é de novembro, então já está no fim do mês
    expect(s.inicial).toBe(130)
  })
})
