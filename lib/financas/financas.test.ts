import { describe, expect, it } from 'vitest'
import { classificar, fluxoNormalizado, mesLocal } from './classificar'
import { grupoDaCategoria } from './categorias'
import { resumoDoMes } from './resumo-mes'
import type { TransacaoBruta } from './tipos'

let n = 0
const tx = (p: Partial<TransacaoBruta>): TransacaoBruta => ({
  id: `t${++n}`,
  descricao: 'COMPRA',
  valor: -10,
  tipo: 'DEBIT',
  data: '2026-11-10T15:00:00.000Z',
  categoria: 'Groceries',
  contaTipo: 'BANK',
  ...p,
})

describe('mesLocal', () => {
  it('usa o fuso de São Paulo na virada do mês', () => {
    expect(mesLocal('2026-12-01T01:00:00.000Z')).toBe('2026-11') // 22h de 30/11 em SP
    expect(mesLocal('2026-12-01T04:00:00.000Z')).toBe('2026-12')
  })
})

describe('fluxoNormalizado', () => {
  it('conta corrente mantém o sinal', () => {
    expect(fluxoNormalizado({ valor: -50, contaTipo: 'BANK' })).toBe(-50)
    expect(fluxoNormalizado({ valor: 80, contaTipo: 'BANK' })).toBe(80)
  })
  it('cartão inverte: compra positiva vira saída, estorno vira entrada', () => {
    expect(fluxoNormalizado({ valor: 50, contaTipo: 'CREDIT' })).toBe(-50)
    expect(fluxoNormalizado({ valor: -20, contaTipo: 'CREDIT' })).toBe(20)
  })
})

describe('grupoDaCategoria', () => {
  it('traduz e agrupa; desconhecida ou nula vira Outros', () => {
    expect(grupoDaCategoria('Pharmacy')).toBe('Saúde')
    expect(grupoDaCategoria('Gas stations')).toBe('Carro e transporte')
    expect(grupoDaCategoria('Algo novo')).toBe('Outros')
    expect(grupoDaCategoria(null)).toBe('Outros')
  })
})

describe('classificar', () => {
  it('compra no cartão é gasto na mesma categoria da conta', () => {
    const c = classificar(tx({ contaTipo: 'CREDIT', valor: 100, categoria: 'Groceries' }))
    expect(c).toMatchObject({ natureza: 'gasto', grupo: 'Mercado', fluxo: -100 })
  })
  it('pagamento de fatura não é gasto, no cartão nem na conta', () => {
    expect(classificar(tx({ contaTipo: 'CREDIT', valor: -500, tipo: 'CREDIT', categoria: 'Credit card payment' })).natureza).toBe('pagamento_fatura')
    expect(classificar(tx({ descricao: 'Pagamento de fatura', categoria: 'Transfers', valor: -500 })).natureza).toBe('pagamento_fatura')
  })
  it('transferência entre contas próprias e investimento ficam de fora', () => {
    expect(classificar(tx({ categoria: 'Same person transfer' })).natureza).toBe('transferencia_propria')
    expect(classificar(tx({ categoria: 'Mutual funds', valor: 30, tipo: 'CREDIT' })).natureza).toBe('investimento')
  })
  it('estorno no cartão é estorno; crédito na conta é entrada', () => {
    expect(classificar(tx({ contaTipo: 'CREDIT', valor: -20, tipo: 'CREDIT' })).natureza).toBe('estorno')
    expect(classificar(tx({ valor: 1000, tipo: 'CREDIT', categoria: 'Transfers' })).natureza).toBe('entrada')
  })
  it('regra do usuário vence a categoria do Pluggy, sem diferenciar acento e caixa', () => {
    const c = classificar(tx({ descricao: 'PADARIA SÃO JOÃO', categoria: 'Shopping' }), [
      { contem: 'sao joao', grupo: 'Comer fora' },
    ])
    expect(c).toMatchObject({ grupo: 'Comer fora', porRegra: true })
  })
})

describe('resumoDoMes', () => {
  const base = [
    tx({ valor: 5000, tipo: 'CREDIT', categoria: 'Transfers', descricao: 'Salário' }),
    tx({ valor: -200, categoria: 'Groceries' }),
    tx({ contaTipo: 'CREDIT', valor: 300, categoria: 'Groceries' }),
    tx({ contaTipo: 'CREDIT', valor: -50, tipo: 'CREDIT', categoria: 'Groceries' }), // estorno
    tx({ contaTipo: 'CREDIT', valor: 120, categoria: 'Pharmacy' }),
    tx({ contaTipo: 'CREDIT', valor: -900, tipo: 'CREDIT', categoria: 'Credit card payment' }),
    tx({ valor: -900, categoria: 'Transfers', descricao: 'Pagamento de fatura' }),
    tx({ categoria: 'Same person transfer', valor: -400 }),
    tx({ categoria: 'Mutual funds', valor: -100 }),
    tx({ valor: -77, categoria: 'Coisa nova', descricao: 'XYZ' }),
    tx({ valor: -999, data: '2026-10-10T15:00:00.000Z' }), // outro mês
  ]

  it('soma entradas, gastos e sobra sem contar duas vezes', () => {
    const r = resumoDoMes(base, '2026-11')
    expect(r.entrou).toBe(5000)
    expect(r.gastou).toBe(200 + 300 - 50 + 120 + 77) // 647
    expect(r.sobrouSemTransferencias).toBe(5000 - 647)
    expect(r.ignoradas).toBe(3)
  })
  it('transferência entre contas suas aparece à parte e entra na sobra pelo líquido', () => {
    const r = resumoDoMes(
      [
        tx({ valor: 3000, tipo: 'CREDIT', categoria: 'Same person transfer' }),
        tx({ valor: -400, categoria: 'Same person transfer' }),
        tx({ valor: -600 }),
        tx({ valor: 1000, tipo: 'CREDIT', categoria: 'Transfers' }),
      ],
      '2026-11',
    )
    expect(r).toMatchObject({
      entrou: 1000,
      gastou: 600,
      veioDeOutraConta: 3000,
      foiParaOutraConta: 400,
      transferenciasLiquido: 2600,
      sobrouSemTransferencias: 400,
      sobrou: 3000,
    })
  })
  it('com os dois lados conectados a transferência se anula e a sobra não muda', () => {
    const r = resumoDoMes(
      [
        tx({ valor: 500, tipo: 'CREDIT', categoria: 'Same person transfer' }),
        tx({ valor: -500, categoria: 'Same person transfer' }),
        tx({ valor: -100 }),
      ],
      '2026-11',
    )
    expect(r.transferenciasLiquido).toBe(0)
    expect(r.sobrou).toBe(r.sobrouSemTransferencias)
  })
  it('agrupa por categoria, estorno abate, ordena do maior para o menor', () => {
    const r = resumoDoMes(base, '2026-11')
    expect(r.porGrupo.map((g) => [g.grupo, g.total])).toEqual([
      ['Mercado', 450],
      ['Saúde', 120],
      ['Outros', 77],
    ])
  })
  it('lista para revisar só o que caiu em Outros sem regra', () => {
    expect(resumoDoMes(base, '2026-11').paraRevisar).toHaveLength(1)
    const comRegra = resumoDoMes(base, '2026-11', [{ contem: 'xyz', grupo: 'Compras' }])
    expect(comRegra.paraRevisar).toHaveLength(0)
    expect(comRegra.porGrupo.find((g) => g.grupo === 'Compras')?.total).toBe(77)
  })
  it('mês sem movimento volta zerado', () => {
    expect(resumoDoMes(base, '2026-01')).toMatchObject({ entrou: 0, gastou: 0, sobrou: 0, porGrupo: [] })
  })
})
