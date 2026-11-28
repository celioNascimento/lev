import { describe, expect, it } from 'vitest'
import { montarExtrato } from './extrato'
import type { TransacaoBruta } from './tipos'

let n = 0
const tx = (o: Partial<TransacaoBruta>): TransacaoBruta => ({
  id: `t${n++}`, descricao: 'X', valor: -10, tipo: 'DEBIT', data: '2026-11-05T15:00:00Z', categoria: 'Groceries', contaTipo: 'BANK', ...o,
})

const dados = [
  tx({ id: 'a', descricao: 'MERCADO', valor: -100, data: '2026-11-03T15:00:00Z' }),
  tx({ id: 'b', descricao: 'SALARIO', valor: 1000, tipo: 'CREDIT', categoria: 'Salary', data: '2026-11-03T16:00:00Z' }),
  tx({ id: 'c', descricao: 'PGTO FATURA', valor: -300, categoria: 'Credit card payment', data: '2026-11-07T15:00:00Z' }),
  tx({ id: 'd', descricao: 'FARMACIA', valor: -50, categoria: 'Pharmacy', data: '2026-11-10T15:00:00Z' }),
]

describe('montarExtrato', () => {
  it('agrupa por dia, do mais recente ao mais antigo, e soma entradas e saídas', () => {
    const e = montarExtrato(dados, '2026-11', 550)
    expect(e.dias.map((d) => d.dia)).toEqual(['2026-11-10', '2026-11-07', '2026-11-03'])
    expect(e.entrou).toBe(1000)
    expect(e.saiu).toBe(450)
    expect(e.dias[2].total).toBe(900)
  })
  it('calcula o saldo do fim de cada dia a partir do saldo de hoje', () => {
    const e = montarExtrato(dados, '2026-11', 550)
    expect(e.dias.map((d) => d.saldoFinal)).toEqual([550, 600, 900])
  })
  it('sem saldo conhecido, não inventa o saldo do dia', () => {
    expect(montarExtrato(dados, '2026-11', null).dias[0].saldoFinal).toBeNull()
  })
  it('só gasto pode ter a categoria corrigida; o resto vem marcado', () => {
    const l = montarExtrato(dados, '2026-11', 550).dias.flatMap((d) => d.linhas)
    expect(l.find((x) => x.id === 'a')).toMatchObject({ editavel: true, aviso: null, grupo: 'Mercado' })
    expect(l.find((x) => x.id === 'b')).toMatchObject({ editavel: false, aviso: 'Entrada' })
    expect(l.find((x) => x.id === 'c')).toMatchObject({ editavel: false })
    expect(l.find((x) => x.id === 'c')?.aviso).toMatch(/não conta como gasto/)
  })
  it('usa a correção de categoria da pessoa', () => {
    const e = montarExtrato(dados, '2026-11', 550, [{ grupo: 'Padaria', transacaoId: 'a' }])
    expect(e.dias.flatMap((d) => d.linhas).find((x) => x.id === 'a')?.grupo).toBe('Padaria')
  })
  it('mostra só o mês pedido, mas usa as movimentações seguintes para o saldo', () => {
    const e = montarExtrato([...dados, tx({ descricao: 'DEZ', valor: -20, data: '2026-12-02T15:00:00Z' })], '2026-11', 530)
    expect(e.dias.map((d) => d.dia)).toEqual(['2026-11-10', '2026-11-07', '2026-11-03'])
    expect(e.dias[0].saldoFinal).toBe(550)
  })
})
