import { describe, expect, it } from 'vitest'
import { gastosDaCategoria } from './gastos-categoria'
import { resumoDoMes } from './resumo-mes'
import type { TransacaoBruta } from './tipos'

const CONFIG = { fechamento: 30, vencimento: 7 }

let n = 0
const t = (o: Partial<TransacaoBruta>): TransacaoBruta => ({
  id: `t${++n}`,
  descricao: 'Compra',
  valor: -10,
  tipo: 'DEBIT',
  data: '2026-11-10T15:00:00.000Z',
  categoria: 'Groceries',
  contaTipo: 'BANK',
  ...o,
})
// No cartão (CREDIT) o gasto vem positivo.
const cartao = (o: Partial<TransacaoBruta>) => t({ contaTipo: 'CREDIT', tipo: 'DEBIT', valor: 50, ...o })

describe('gastosDaCategoria', () => {
  it('lista só os gastos da categoria e do mês, do maior para o menor', () => {
    const transacoes = [
      t({ descricao: 'Mercado A', valor: -120 }),
      t({ descricao: 'Mercado B', valor: -300 }),
      t({ descricao: 'Padaria', valor: -15.5 }),
      t({ descricao: 'Cinema', valor: -60, categoria: 'Movies and video' }),
      t({ descricao: 'Mercado de outubro', valor: -999, data: '2026-10-10T15:00:00.000Z' }),
    ]
    const r = gastosDaCategoria(transacoes, '2026-11', 'Mercado')
    expect(r.gastos.map((g) => g.descricao)).toEqual(['Mercado B', 'Mercado A', 'Padaria'])
    expect(r.total).toBe(435.5)
    expect(r.quantidade).toBe(3)
  })

  it('a soma da lista bate com o total do card, para todas as categorias (conta e cartão, pelo caixa)', () => {
    const transacoes = [
      t({ valor: -120.1 }),
      t({ valor: -0.2 }),
      t({ valor: -33.33, categoria: 'Restaurants' }),
      // compra de 12/11 no cartão, fatura fecha dia 30 e vence dia 7: cai em dezembro
      cartao({ valor: 80, data: '2026-11-12T15:00:00.000Z', categoria: 'Groceries' }),
      // compra de 20/10 no cartão: cai em novembro
      cartao({ valor: 70.7, data: '2026-10-20T15:00:00.000Z', categoria: 'Groceries' }),
      cartao({ valor: 25, data: '2026-10-21T15:00:00.000Z', categoria: 'Restaurants' }),
      // estorno no cartão abate da categoria
      cartao({ valor: -10, data: '2026-10-22T15:00:00.000Z', categoria: 'Groceries' }),
    ]
    for (const mes of ['2026-10', '2026-11', '2026-12']) {
      const resumo = resumoDoMes(transacoes, mes, [], CONFIG)
      for (const linha of resumo.porGrupo) {
        const r = gastosDaCategoria(transacoes, mes, linha.grupo, [], CONFIG)
        expect(r.total).toBe(linha.total)
        expect(r.quantidade).toBe(linha.quantidade)
        expect(r.gastos.reduce((s, g) => s + Math.round(g.valor * 100), 0) / 100).toBe(linha.total)
      }
    }
  })

  it('o cartão conta no mês da fatura, não no da compra', () => {
    const transacoes = [cartao({ descricao: 'Compra de 12/11', valor: 80, data: '2026-11-12T15:00:00.000Z' })]
    expect(gastosDaCategoria(transacoes, '2026-11', 'Mercado', [], CONFIG).gastos).toHaveLength(0)
    const dez = gastosDaCategoria(transacoes, '2026-12', 'Mercado', [], CONFIG)
    expect(dez.gastos).toHaveLength(1)
    expect(dez.gastos[0].origem).toBe('cartao')
    expect(dez.gastos[0].dia).toBe('2026-11-12')
  })

  it('estorno abate o total e vai para o fim da lista', () => {
    const transacoes = [
      cartao({ valor: 200, data: '2026-10-20T15:00:00.000Z' }),
      cartao({ valor: -50, data: '2026-10-21T15:00:00.000Z', descricao: 'Estorno loja' }),
      cartao({ valor: 30, data: '2026-10-22T15:00:00.000Z' }),
    ]
    const r = gastosDaCategoria(transacoes, '2026-11', 'Mercado', [], CONFIG)
    expect(r.total).toBe(180)
    expect(r.gastos.map((g) => g.valor)).toEqual([200, 30, -50])
  })

  it('pagamento de fatura, transferência entre contas, investimento e entrada ficam de fora', () => {
    const transacoes = [
      t({ valor: -100, categoria: 'Credit card payment' }),
      t({ valor: -100, categoria: 'Same person transfer' }),
      t({ valor: -100, categoria: 'Fixed income' }),
      t({ valor: 500, tipo: 'CREDIT', categoria: 'Salary' }),
      t({ valor: -40 }),
    ]
    const r = gastosDaCategoria(transacoes, '2026-11', 'Mercado')
    expect(r.total).toBe(40)
    expect(r.quantidade).toBe(1)
  })

  it('a regra da pessoa muda a categoria: a compra vai para a lista da categoria nova', () => {
    const transacoes = [t({ id: 'x1', descricao: 'Loja do Zé', valor: -80 }), t({ id: 'x2', descricao: 'Outra loja', valor: -20 })]
    const regras = [{ grupo: 'Casa', transacaoId: 'x1' }]
    expect(gastosDaCategoria(transacoes, '2026-11', 'Casa', regras).gastos.map((g) => g.id)).toEqual(['x1'])
    expect(gastosDaCategoria(transacoes, '2026-11', 'Mercado', regras).gastos.map((g) => g.id)).toEqual(['x2'])
  })

  it('traz nota, parcela (do banco ou lida da descrição) e a origem', () => {
    const transacoes = [
      cartao({ descricao: 'Sofá 2/10', valor: 300, data: '2026-10-20T15:00:00.000Z', nota: 'sala' }),
      cartao({ descricao: 'Geladeira', valor: 200, data: '2026-10-21T15:00:00.000Z', parcela: { atual: 3, total: 12 } }),
      t({ descricao: 'Padaria', valor: -9 }),
    ]
    const r = gastosDaCategoria(transacoes, '2026-11', 'Mercado', [], CONFIG)
    const sofa = r.gastos.find((g) => g.descricao === 'Sofá 2/10')
    expect(sofa).toMatchObject({ nota: 'sala', parcela: { atual: 2, total: 10 }, origem: 'cartao' })
    expect(r.gastos.find((g) => g.descricao === 'Geladeira')?.parcela).toEqual({ atual: 3, total: 12 })
    expect(r.gastos.find((g) => g.descricao === 'Padaria')).toMatchObject({ nota: null, parcela: null, origem: 'conta' })
  })

  it('participação é a fatia da categoria no que saiu no mês, e zero quando não saiu nada', () => {
    const transacoes = [t({ valor: -75 }), t({ valor: -25, categoria: 'Restaurants' })]
    expect(gastosDaCategoria(transacoes, '2026-11', 'Mercado').participacao).toBe(75)
    expect(gastosDaCategoria([], '2026-11', 'Mercado').participacao).toBe(0)
  })

  it('categoria sem gasto no mês devolve lista vazia, sem quebrar', () => {
    expect(gastosDaCategoria([t({})], '2026-11', 'Viagem')).toMatchObject({ total: 0, quantidade: 0, gastos: [] })
  })
})
