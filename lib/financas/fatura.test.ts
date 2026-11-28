import { describe, expect, it } from 'vitest'
import { montarPainel } from './painel'
import { resumoDoMes } from './resumo-mes'
import type { TransacaoBruta } from './tipos'
import { CONFIG_PADRAO, configEfetiva, descreverConfig, diaMes, mesDoCaixa, proximoVencimento } from './fatura'

const iso = (dia: string) => `${dia}T15:00:00Z`

describe('mesDoCaixa', () => {
  it('fecha no último dia: a compra de qualquer dia do mês sai da conta no mês seguinte', () => {
    expect(mesDoCaixa(iso('2026-10-01'), CONFIG_PADRAO)).toBe('2026-11')
    expect(mesDoCaixa(iso('2026-10-31'), CONFIG_PADRAO)).toBe('2026-11')
    expect(mesDoCaixa(iso('2026-12-20'), CONFIG_PADRAO)).toBe('2027-01')
  })
  it('fecha no dia 25 e vence no dia 5: compra até o dia 25 vence no mês seguinte; depois, daquele a seguir', () => {
    const c = { fechamento: 25, vencimento: 5 }
    expect(mesDoCaixa(iso('2026-10-25'), c)).toBe('2026-11')
    expect(mesDoCaixa(iso('2026-10-26'), c)).toBe('2026-12')
  })
  it('vencimento depois do fechamento cai no mesmo mês', () => {
    expect(mesDoCaixa(iso('2026-10-03'), { fechamento: 5, vencimento: 15 })).toBe('2026-10')
    expect(mesDoCaixa(iso('2026-10-06'), { fechamento: 5, vencimento: 15 })).toBe('2026-11')
  })
  it('usa o mês que o Pluggy informou, e ignora lixo', () => {
    expect(mesDoCaixa(iso('2026-10-10'), CONFIG_PADRAO, '2026-10')).toBe('2026-10')
    expect(mesDoCaixa(iso('2026-10-10'), CONFIG_PADRAO, 'lixo')).toBe('2026-11')
  })
  it('respeita o fuso de São Paulo (compra às 23h do dia 31 ainda é do dia 31)', () => {
    expect(mesDoCaixa('2026-11-01T01:30:00Z', CONFIG_PADRAO)).toBe('2026-11') // 31/10 22:30 em SP
  })
})

describe('configEfetiva', () => {
  it('usa o padrão sem cadastro, o cadastro da pessoa e, por cima, o que o Pluggy informar', () => {
    expect(configEfetiva(null)).toEqual({ fechamento: null, vencimento: 7 })
    expect(configEfetiva({ fechamento: null, vencimento: 10 })).toEqual({ fechamento: null, vencimento: 10 })
    expect(configEfetiva({ fechamento: null, vencimento: 10 }, { fechamentoISO: '2026-11-25', vencimentoISO: '2026-12-03' })).toEqual({ fechamento: 25, vencimento: 3 })
  })
})

describe('proximoVencimento', () => {
  it('é o dia deste mês se ainda não passou, senão o do próximo', () => {
    expect(proximoVencimento('2026-11-28', CONFIG_PADRAO)).toBe('2026-12-07')
    expect(proximoVencimento('2026-12-03', CONFIG_PADRAO)).toBe('2026-12-07')
    expect(proximoVencimento('2026-12-07', CONFIG_PADRAO)).toBe('2026-12-07')
    expect(proximoVencimento('2026-12-31', { fechamento: null, vencimento: 31 })).toBe('2026-12-31')
    expect(proximoVencimento('2027-01-31', { fechamento: null, vencimento: 31 })).toBe('2027-01-31')
    expect(proximoVencimento('2027-02-01', { fechamento: null, vencimento: 31 })).toBe('2027-02-28')
  })
})

describe('textos', () => {
  it('formata o dia e descreve a configuração', () => {
    expect(diaMes('2026-12-07')).toBe('07/12')
    expect(descreverConfig(CONFIG_PADRAO)).toBe('A fatura fecha no último dia do mês e vence no dia 7.')
    expect(descreverConfig({ fechamento: 25, vencimento: 5 })).toBe('A fatura fecha no dia 25 e vence no dia 5.')
  })
})

describe('resumo pelo caixa', () => {
  let n = 0
  const tx = (o: Partial<TransacaoBruta>): TransacaoBruta => ({ id: `t${n++}`, descricao: 'X', valor: -10, tipo: 'DEBIT', data: iso('2026-11-05'), categoria: 'Groceries', contaTipo: 'BANK', ...o })
  const cartao = (o: Partial<TransacaoBruta>) => tx({ contaTipo: 'CREDIT', valor: 100, ...o })
  const dados = [
    tx({ valor: -50, data: iso('2026-11-10') }), // conta: sai em novembro
    cartao({ valor: 300, data: iso('2026-10-20') }), // cartão de outubro: sai em novembro
    cartao({ valor: 700, data: iso('2026-11-20') }), // cartão de novembro: sai em dezembro
    cartao({ valor: 1000, data: iso('2026-10-25'), categoria: 'Credit card payment' }), // pagamento da fatura: fora
  ]
  it('por compra: novembro tem a compra de novembro; pelo caixa: tem a de outubro', () => {
    expect(resumoDoMes(dados, '2026-11').gastou).toBe(750)
    expect(resumoDoMes(dados, '2026-11', [], CONFIG_PADRAO).gastou).toBe(350)
    expect(resumoDoMes(dados, '2026-12', [], CONFIG_PADRAO).gastou).toBe(700)
  })
  it('o mês anterior do painel também segue a visão escolhida', () => {
    const p = montarPainel(dados, '2026-12', [], CONFIG_PADRAO)
    expect(p.resumo.gastou).toBe(700)
    expect(p.linhas[0].anterior).toBe(350)
  })
  it('usa o mês de fatura informado pelo Pluggy', () => {
    const d = [cartao({ valor: 200, data: iso('2026-11-20'), faturaMes: '2026-11' })]
    expect(resumoDoMes(d, '2026-11', [], CONFIG_PADRAO).gastou).toBe(200)
  })
})
