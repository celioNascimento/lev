import { describe, expect, it } from 'vitest'
import { mesDaFaturaAberta, mesSugeridoDoPagamento, opcoesDoMes, pagamentosDeFatura, resumoCaixa } from './caixa'
import type { ConfigFatura } from './fatura'
import type { TransacaoBruta } from './tipos'

const CFG: ConfigFatura = { fechamento: null, vencimento: 7 }
let n = 0
const t = (o: Partial<TransacaoBruta>): TransacaoBruta => ({
  id: `t${++n}`, descricao: 'Mercado', valor: -10, tipo: 'DEBIT', data: '2026-10-10T12:00:00-03:00', categoria: null, contaTipo: 'BANK', ...o,
})
const pagamento = (valor: number, data: string, o: Partial<TransacaoBruta> = {}) => t({ descricao: 'Pagamento de fatura', valor: -valor, categoria: 'Transfers', data, ...o })

describe('mês da fatura paga', () => {
  it('pagou até o vencimento (dia 7): conta no mês do vencimento mais próximo', () => {
    expect(mesSugeridoDoPagamento('2026-10-03', CFG)).toBe('2026-10')
    expect(mesSugeridoDoPagamento('2026-10-31', CFG)).toBe('2026-11')
    expect(mesSugeridoDoPagamento('2026-09-01', CFG)).toBe('2026-09')
  })
  it('a fatura aberta hoje é a do próximo vencimento', () => {
    expect(mesDaFaturaAberta('2026-11-28', CFG)).toBe('2026-12')
    expect(mesDaFaturaAberta('2026-11-02', CFG)).toBe('2026-11')
  })
  it('lista só pagamentos do banco, o mais novo primeiro, e a escolha da pessoa vence a sugestão', () => {
    const l = pagamentosDeFatura([
      pagamento(1937.7, '2026-10-03T12:00:00-03:00'),
      pagamento(2587.67, '2026-10-31T12:00:00-03:00', { mesFatura: '2026-10' }),
      t({ contaTipo: 'CREDIT', descricao: 'Pagamento recebido', valor: -2587.67, categoria: 'Credit card payment', tipo: 'CREDIT' }),
    ], CFG)
    expect(l.map((p) => [p.valor, p.mesFatura, p.confirmado])).toEqual([[2587.67, '2026-10', true], [1937.7, '2026-10', false]])
  })
  it('as opções são o mês do pagamento e o seguinte', () => {
    expect(opcoesDoMes({ mesPago: '2026-12' })).toEqual(['2026-12', '2027-01'])
  })
})

describe('resumoCaixa (outubro do Célio)', () => {
  const outubro = [
    t({ descricao: 'Transferência Recebida|CELIO ROBERTO R', valor: 2969.23, tipo: 'CREDIT', categoria: 'Same person transfer', data: '2026-10-30T12:00:00-03:00' }),
    t({ descricao: 'Transferência Recebida', valor: 206.82, tipo: 'CREDIT', categoria: 'Transfers', data: '2026-10-20T12:00:00-03:00' }),
    t({ descricao: 'Transferência Recebida|CELIO ROBERTO R', valor: 271.92, tipo: 'CREDIT', categoria: 'Same person transfer', data: '2026-10-01T12:00:00-03:00' }),
    t({ descricao: 'Resgate RDB', valor: 269, tipo: 'CREDIT', categoria: 'Investments', data: '2026-10-09T12:00:00-03:00' }),
    t({ descricao: 'Pix|COPEL', valor: -285.71, categoria: 'Electricity', data: '2026-10-05T12:00:00-03:00' }),
    t({ descricao: 'Pix|MAREE', valor: -268.92, categoria: 'Services', data: '2026-10-09T12:00:00-03:00' }),
    t({ descricao: 'Pix|Celio R', valor: -198.32, categoria: 'Same person transfer', data: '2026-10-05T12:00:00-03:00' }),
    t({ contaTipo: 'CREDIT', valor: 500, categoria: 'Shopping', data: '2026-10-12T12:00:00-03:00' }), // compra no cartão: fica de fora
    pagamento(1937.7, '2026-10-03T12:00:00-03:00'),
    pagamento(2587.67, '2026-10-31T12:00:00-03:00'),
  ]
  it('só entra renda reconhecida: sem marcar, o salário da mesma pessoa não conta', () => {
    const r = resumoCaixa(outubro, '2026-10', '2026-11-28', CFG, 3405.96)
    expect(r.entrou).toBe(206.82)
    expect(r.saiu).toBe(554.63)
    expect(r.fatura).toBe(1937.7) // a de 31/10 é de novembro
    expect(r.pagamentos.map((p) => p.valor)).toEqual([2587.67, 1937.7]) // a de 31/10 aparece para a pessoa escolher o mês
  })
  it('com o salário marcado como renda, entra no "Entrou"', () => {
    const marcado = outubro.map((x) => (x.descricao.includes('CELIO') && x.valor === 2969.23 ? { ...x, renda: true } : x))
    const r = resumoCaixa(marcado, '2026-10', '2026-11-28', CFG, 3405.96)
    expect(r.entrou).toBe(3176.05)
    expect(r.sobrou).toBe(3176.05 - 554.63 - 1937.7)
  })
  it('novembro leva a fatura paga em 31/10; dezembro, a fatura em aberto', () => {
    const nov = resumoCaixa(outubro, '2026-11', '2026-11-28', CFG, 3405.96)
    expect(nov.fatura).toBe(2587.67)
    expect(nov.faturaPaga).toBe(true)
    expect(nov.faturaAberta).toBe(false)
    const dez = resumoCaixa(outubro, '2026-12', '2026-11-28', CFG, 3405.96)
    expect(dez.fatura).toBe(3405.96)
    expect(dez.faturaAberta).toBe(true)
    expect(dez.faturaPaga).toBe(false)
  })
  it('sem cartão ou sem fatura em aberto, a fatura é zero', () => {
    expect(resumoCaixa([], '2026-12', '2026-11-28', CFG, null).fatura).toBe(0)
    expect(resumoCaixa([], '2026-12', '2026-11-28', CFG, 0).faturaAberta).toBe(false)
  })
  it('gasto em dinheiro lançado à mão conta como saída', () => {
    const r = resumoCaixa([t({ manual: true, valor: -40, data: '2026-11-03T12:00:00-03:00' })], '2026-11', '2026-11-28', CFG, null)
    expect(r.saiu).toBe(40)
  })
})
