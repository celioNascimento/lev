import { describe, expect, it } from 'vitest'
import { detectarParcela, montarPainelCartao } from './cartao'
import { agruparInvestimentos, chaveCategoria, faixaDeValor, instituicaoDe, montarPainelInvestimentos, nomeCurto, rotuloTipo } from './investimentos'
import { resolverMes } from './periodo'
import type { TransacaoBruta } from './tipos'

let n = 0
const compra = (o: Partial<TransacaoBruta>): TransacaoBruta => ({
  id: `c${++n}`, descricao: 'LOJA', valor: 50, tipo: 'DEBIT', data: '2026-11-10T15:00:00Z', categoria: 'Groceries', contaTipo: 'CREDIT', ...o,
})

describe('detectarParcela', () => {
  it('lê "3/5" no fim da descrição', () => {
    expect(detectarParcela('Zp*Delmasch 3/3')).toEqual({ atual: 3, total: 3 })
    expect(detectarParcela('LOJA X 2/10')).toEqual({ atual: 2, total: 10 })
  })
  it('ignora datas e números soltos', () => {
    expect(detectarParcela('PAGTO 15/11 LOJA')).toBeNull()
    expect(detectarParcela('LOJA 13/12')).toBeNull()
    expect(detectarParcela('MERCADO 1/1')).toBeNull()
    expect(detectarParcela('LOJA')).toBeNull()
  })
})

describe('montarPainelCartao', () => {
  const dados = [
    compra({ valor: 100 }),
    compra({ valor: 300, categoria: 'Pharmacy', descricao: 'FARMA 2/4', data: '2026-11-11T15:00:00Z' }),
    compra({ valor: -40, tipo: 'CREDIT', categoria: 'Groceries' }), // estorno
    compra({ valor: -900, tipo: 'CREDIT', categoria: 'Credit card payment' }),
    compra({ valor: -20, contaTipo: 'BANK', categoria: 'Groceries' }), // conta, não entra
    compra({ valor: 70, data: '2026-10-10T15:00:00Z' }), // outro mês
  ]
  it('soma só o cartão do mês, com estorno abatendo e sem o pagamento da fatura', () => {
    const p = montarPainelCartao(dados, '2026-11', null)
    expect(p.total).toBe(100 + 300 - 40)
    expect(p.quantidade).toBe(3)
  })
  it('agrupa por dia (mais recente primeiro) e lista as maiores compras', () => {
    const p = montarPainelCartao(dados, '2026-11', null)
    expect(p.porDia.map((d) => d.dia)).toEqual(['2026-11-11', '2026-11-10'])
    expect(p.maiores[0]).toMatchObject({ valor: 300, grupo: 'Saúde' })
  })
  it('filtra por grupo mas mantém todos os grupos para os filtros', () => {
    const p = montarPainelCartao(dados, '2026-11', 'Saúde')
    expect(p.total).toBe(300)
    expect(p.grupos.map((g) => g.grupo)).toEqual(['Saúde', 'Mercado'])
  })
  it('estima parcelas futuras pela descrição', () => {
    expect(montarPainelCartao(dados, '2026-11', null).parcelasFuturas).toBe(600) // 2 parcelas de 300 ainda por vir
  })
})

describe('investimentos', () => {
  const lista = [
    { id: '1', nome: 'NU RESERVA IMEDIATA FUNDO DE INVESTIMENTO FINANCEIRO', tipo: 'MUTUAL_FUND', subtipo: 'FIXED_INCOME_FUND', saldo: 10000, valorAplicado: null },
    { id: '2', nome: 'CDB - NU FINANCEIRA S.A. - SOCIEDADE DE CREDITO', tipo: 'FIXED_INCOME', subtipo: 'CDB', saldo: 1100, valorAplicado: 1000 },
    { id: '3', nome: 'CDB - NU FINANCEIRA S.A. - SOCIEDADE DE CREDITO', tipo: 'FIXED_INCOME', subtipo: 'CDB', saldo: 550, valorAplicado: 500 },
    { id: '4', nome: 'Tesouro IPCA+ 2029', tipo: 'FIXED_INCOME', subtipo: 'TREASURY', saldo: 585, valorAplicado: 487 },
    { id: '5', nome: 'CDB zerado', tipo: 'FIXED_INCOME', subtipo: null, saldo: 0, valorAplicado: 0 },
  ]
  it('calcula lucro só sobre quem informa o valor aplicado', () => {
    const p = montarPainelInvestimentos(lista)
    expect(p.total).toBe(12235)
    expect(p.aplicado).toBe(1987)
    expect(p.lucro).toBe(1100 + 550 + 585 - 1987) // 248
    expect(p.comValorAplicado).toBe(3)
    expect(p.quantidade).toBe(4)
    expect(p.lucroPct).toBe(12.48)
  })
  it('divide por tipo, do maior para o menor, e esconde o que está zerado', () => {
    const p = montarPainelInvestimentos(lista)
    expect(p.fatias.map((f) => f.rotulo)).toEqual(['Fundos', 'CDB', 'Tesouro Direto'])
    expect(p.fatias[1]).toMatchObject({ quantidade: 2, total: 1650 })
    expect(p.itens.find((i) => i.id === '1')?.lucro).toBeNull()
  })
  it('rótulos e nomes curtos em português legível', () => {
    expect(rotuloTipo({ tipo: 'EQUITY', subtipo: 'BDR' })).toBe('Ações e BDRs')
    expect(nomeCurto('CDB - NU FINANCEIRA S.A. - SOCIEDADE DE CREDITO, FINANCIAMENTO')).toBe('CDB Nu Financeira')
    expect(nomeCurto('NU RESERVA IMEDIATA FUNDO DE INVESTIMENTO FINANCEIRO')).toBe('Nu Reserva Imediata')
    expect(nomeCurto('Tesouro IPCA+ 2029')).toBe('Tesouro IPCA+ 2029')
  })
  it('lista vazia não quebra', () => {
    expect(montarPainelInvestimentos([])).toMatchObject({ total: 0, lucro: 0, lucroPct: null, fatias: [] })
  })
})

describe('resolverMes', () => {
  it('aceita meses válidos até hoje e cai em hoje nos outros casos', () => {
    expect(resolverMes('2026-10', '2026-11')).toBe('2026-10')
    expect(resolverMes('2027-01', '2026-11')).toBe('2026-11')
    expect(resolverMes('2027-01', '2026-11', '2027-11')).toBe('2027-01')
    expect(resolverMes('2028-01', '2026-11', '2027-11')).toBe('2026-11')
    expect(resolverMes('lixo', '2026-11')).toBe('2026-11')
    expect(resolverMes(undefined, '2026-11')).toBe('2026-11')
  })
})

import { evolucaoInvestimentos } from './investimentos'

describe('evolucaoInvestimentos', () => {
  it('soma por dia; o lucro ignora quem não informa valor aplicado', () => {
    const r = evolucaoInvestimentos([
      { dia: '2026-11-29', saldo: 1100, valorAplicado: 1000 },
      { dia: '2026-11-29', saldo: 5000, valorAplicado: null },
      { dia: '2026-11-28', saldo: 1080, valorAplicado: 1000 },
      { dia: '2026-11-28', saldo: 4990, valorAplicado: null },
    ])
    expect(r).toEqual([
      { dia: '2026-11-28', saldo: 6070, lucro: 80 },
      { dia: '2026-11-29', saldo: 6100, lucro: 100 },
    ])
  })
  it('sem histórico, lista vazia', () => {
    expect(evolucaoInvestimentos([])).toEqual([])
  })
})

describe('parcela vinda do banco', () => {
  it('vale mais que a leitura da descrição', () => {
    const p = montarPainelCartao(
      [compra({ descricao: 'LOJA 1/2', valor: 100, parcela: { atual: 2, total: 5 } })],
      '2026-11',
      null,
    )
    expect(p.porDia[0].compras[0].parcela).toEqual({ atual: 2, total: 5 })
    expect(p.parcelasFuturas).toBe(300)
  })
})

describe('montarPainelCartao por fatura', () => {
  const cfg = { fechamento: null, vencimento: 7 }
  const c = (valor: number, data: string, extra: Record<string, unknown> = {}) => ({ id: `${data}${valor}`, descricao: 'LOJA', valor, tipo: 'DEBIT' as const, data: `${data}T15:00:00-03:00`, categoria: 'Groceries', contaTipo: 'CREDIT' as const, ...extra })
  it('a fatura de dezembro reúne as compras de novembro; a escolha da pessoa vence', () => {
    const dados = [c(100, '2026-11-10'), c(40, '2026-12-02'), c(25, '2026-11-20', { faturaMes: '2027-01', faturaAjustada: true })]
    expect(montarPainelCartao(dados, '2026-12', null, [], cfg).total).toBe(100)
    expect(montarPainelCartao(dados, '2027-01', null, [], cfg).total).toBe(65)
  })
})

describe('agrupar investimentos', () => {
  const cdb = { tipo: 'FIXED_INCOME', subtipo: 'CDB', emissor: 'NU FINANCEIRA S.A. - SOCIEDADE DE CREDITO' }
  const lista = [
    { id: 'f', nome: 'NU RESERVA IMEDIATA FUNDO', tipo: 'MUTUAL_FUND', subtipo: null, saldo: 10000, valorAplicado: null, categoria: 'Reserva' },
    { id: 'a', nome: 'CDB A', ...cdb, saldo: 500, valorAplicado: 400, categoria: ' reserva ' },
    { id: 'b', nome: 'CDB B', ...cdb, saldo: 50, valorAplicado: 40, categoria: null },
    { id: 't', nome: 'Tesouro IPCA+ 2029', tipo: 'FIXED_INCOME', subtipo: 'TREASURY', saldo: 600, valorAplicado: 500, categoria: 'Longo prazo' },
    { id: 'z', nome: 'Zerado', ...cdb, saldo: 0, valorAplicado: 10 },
  ]
  it('as faixas de valor', () => {
    expect([faixaDeValor(1000), faixaDeValor(999.99), faixaDeValor(100), faixaDeValor(99.99)]).toEqual(['Acima de R$ 1.000', 'De R$ 100 a R$ 1.000', 'De R$ 100 a R$ 1.000', 'Abaixo de R$ 100'])
  })
  it('instituição: emissor, depois dedução por tipo, depois "não informada"', () => {
    expect(instituicaoDe(lista[1])).toBe('Nubank')
    expect(instituicaoDe(lista[0])).toBe('Nubank')
    expect(instituicaoDe(lista[3])).toBe('Tesouro Nacional')
    expect(instituicaoDe({ nome: 'X', tipo: 'OTHER', subtipo: null, emissor: null })).toBe('Não informada')
  })
  it('categorias com maiúscula, espaço e acento diferentes são a mesma', () => {
    expect(chaveCategoria(' RESERVÁ  ')).toBe(chaveCategoria('reserva'))
    const g = agruparInvestimentos(lista, 'minhas')
    expect(g.map((x) => x.rotulo)).toEqual(['Reserva', 'Longo prazo', 'Sem categoria'])
    expect(g[0]).toMatchObject({ total: 10500, quantidade: 2, semValor: 1, aplicado: 400, lucro: 100 })
  })
  it('por valor, em ordem fixa; ignora saldo zerado; as % fecham 100', () => {
    const g = agruparInvestimentos(lista, 'valor')
    expect(g.map((x) => x.rotulo)).toEqual(['Acima de R$ 1.000', 'De R$ 100 a R$ 1.000', 'Abaixo de R$ 100'])
    expect(g.reduce((s, x) => s + x.quantidade, 0)).toBe(4)
    expect(Math.round(g.reduce((s, x) => s + x.pct, 0))).toBe(100)
  })
  it('grupo sem nenhum valor aplicado tem lucro nulo', () => {
    expect(agruparInvestimentos(lista, 'tipo').find((x) => x.rotulo === 'Fundos')).toMatchObject({ lucro: null, lucroPct: null, semValor: 1 })
  })
  it('painel traz consolidado, sugestões de categoria e as outras do mesmo tipo sem categoria', () => {
    const p = montarPainelInvestimentos(lista)
    expect(p.comValor).toMatchObject({ quantidade: 3, saldo: 1150, aplicado: 940, lucro: 210 })
    expect(p.semValor).toEqual({ quantidade: 1, saldo: 10000 })
    expect(p.categorias).toEqual(['Longo prazo', 'Reserva'])
    expect(p.itens.find((i) => i.id === 'a')?.semCategoriaDoMesmoTipo).toEqual(['b'])
  })
})
