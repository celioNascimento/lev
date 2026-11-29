import { describe, expect, it } from 'vitest'
import { montarPainel } from './painel'
import { resumoDoMes } from './resumo-mes'
import type { TransacaoBruta } from './tipos'
import { CONFIG_PADRAO, comFechamentos, configEfetiva, descreverConfig, diaMes, fechamentoDaFatura, mesDoCaixa, proximoVencimento } from './fatura'

const iso = (dia: string) => `${dia}T15:00:00Z`

describe('mesDoCaixa', () => {
  it('fecha no último dia: a compra do mês sai da conta no mês seguinte; a do dia do fechamento, no outro', () => {
    expect(mesDoCaixa(iso('2026-10-01'), CONFIG_PADRAO)).toBe('2026-11')
    expect(mesDoCaixa(iso('2026-10-30'), CONFIG_PADRAO)).toBe('2026-11')
    expect(mesDoCaixa(iso('2026-10-31'), CONFIG_PADRAO)).toBe('2026-12')
    expect(mesDoCaixa(iso('2026-12-20'), CONFIG_PADRAO)).toBe('2027-01')
  })
  it('fecha no dia 25 e vence no dia 5: compra antes do dia 25 vence no mês seguinte; a partir dele, no outro', () => {
    const c = { fechamento: 25, vencimento: 5 }
    expect(mesDoCaixa(iso('2026-10-24'), c)).toBe('2026-11')
    expect(mesDoCaixa(iso('2026-10-25'), c)).toBe('2026-12')
    expect(mesDoCaixa(iso('2026-10-26'), c)).toBe('2026-12')
  })
  it('vencimento depois do fechamento cai no mesmo mês', () => {
    expect(mesDoCaixa(iso('2026-10-04'), { fechamento: 5, vencimento: 15 })).toBe('2026-10')
    expect(mesDoCaixa(iso('2026-10-05'), { fechamento: 5, vencimento: 15 })).toBe('2026-11')
    expect(mesDoCaixa(iso('2026-10-06'), { fechamento: 5, vencimento: 15 })).toBe('2026-11')
  })
  it('usa o mês que o Pluggy informou, e ignora lixo', () => {
    expect(mesDoCaixa(iso('2026-10-10'), CONFIG_PADRAO, '2026-10')).toBe('2026-10')
    expect(mesDoCaixa(iso('2026-10-10'), CONFIG_PADRAO, 'lixo')).toBe('2026-11')
  })
  it('respeita o fuso de São Paulo (30/10 às 22h30 em SP ainda é dia 30, não 31)', () => {
    expect(mesDoCaixa('2026-10-31T01:30:00Z', CONFIG_PADRAO)).toBe('2026-11')
  })
  it('caso real do Nubank: fecha dia 30; compras de 29/10 são de novembro e as de 30/10 e 31/10 são de dezembro', () => {
    const nubank = { fechamento: 30, vencimento: 7 }
    expect(mesDoCaixa(iso('2026-10-29'), nubank)).toBe('2026-11')
    expect(mesDoCaixa(iso('2026-10-30'), nubank)).toBe('2026-12')
    expect(mesDoCaixa(iso('2026-10-31'), nubank)).toBe('2026-12')
    expect(mesDoCaixa(iso('2026-11-29'), nubank)).toBe('2026-12')
    expect(mesDoCaixa(iso('2026-11-30'), nubank)).toBe('2027-01')
  })
  it('o fechamento digitado de uma fatura vale mais que o dia configurado, só para ela', () => {
    const c = comFechamentos({ fechamento: 30, vencimento: 7 }, [{ mes: '2026-12', fechamento: '2026-12-02' }, { mes: '2027-01', fechamento: null }])
    expect(mesDoCaixa(iso('2026-12-01'), c)).toBe('2026-12') // fatura de dezembro só fechou em 02/12
    expect(mesDoCaixa(iso('2026-12-02'), c)).toBe('2027-01')
    expect(mesDoCaixa(iso('2026-10-29'), c)).toBe('2026-11') // as outras seguem o dia 30
  })
})

describe('fechamentoDaFatura / comFechamentos', () => {
  it('usa o digitado do mês, senão calcula pelo dia configurado; ignora data inválida', () => {
    expect(fechamentoDaFatura('2026-12', { fechamento: 30, vencimento: 7 })).toBe('2026-11-30')
    expect(fechamentoDaFatura('2026-12', { fechamento: 30, vencimento: 7, fechamentos: { '2026-12': '2026-12-02' } })).toBe('2026-12-02')
    expect(fechamentoDaFatura('2026-12', { fechamento: 30, vencimento: 7, fechamentos: { '2026-12': 'lixo' } })).toBe('2026-11-30')
  })
  it('não muda a configuração quando não há fechamento digitado', () => {
    const c = { fechamento: 30, vencimento: 7 }
    expect(comFechamentos(c, [{ mes: '2026-12', fechamento: null }])).toBe(c)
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
