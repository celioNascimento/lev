import { describe, expect, it } from 'vitest'
import { chaveParcela, comprasSemProjeto, gastosDoProjeto, podeMarcarProjeto, previstoXGasto } from './gastos'
import { montarOrcamento } from './orcamento'
import type { TransacaoBruta } from '@/lib/financas/tipos'

let n = 0
const t = (o: Partial<TransacaoBruta>): TransacaoBruta => ({
  id: `t${++n}`, descricao: 'Compra', valor: -10, tipo: 'DEBIT', data: '2026-11-10T15:00:00.000Z', categoria: 'Groceries', contaTipo: 'BANK', ...o,
})
const P = 'proj-1'

describe('chaveParcela', () => {
  it('é a mesma em todas as parcelas, ignorando o "n/m", a caixa, o acento e o valor', () => {
    const a = chaveParcela({ descricao: 'LOJA PISO LTDA 2/5', contaId: 'c1' })
    const b = chaveParcela({ descricao: 'Loja Píso Ltda 3/5', contaId: 'c1' })
    const c = chaveParcela({ descricao: 'Loja Piso Ltda - 4/5', contaId: 'c1' })
    expect(a).toBe('loja piso ltda|5|c1')
    expect(b).toBe(a)
    expect(c).toBe(a)
  })
  it('usa a parcela informada pelo banco quando a descrição não traz o "n/m"', () => {
    expect(chaveParcela({ descricao: 'Casas Bahia', parcela: { atual: 2, total: 10 }, contaId: 'c1' })).toBe('casas bahia|10|c1')
  })
  it('compras com total de parcelas ou conta diferentes não se misturam', () => {
    const base = chaveParcela({ descricao: 'Loja 2/5', contaId: 'c1' })
    expect(chaveParcela({ descricao: 'Loja 2/6', contaId: 'c1' })).not.toBe(base)
    expect(chaveParcela({ descricao: 'Loja 2/5', contaId: 'c2' })).not.toBe(base)
  })
  it('sem parcela ou sem conta, não há chave (marca só a própria compra)', () => {
    expect(chaveParcela({ descricao: 'Mercado Central', contaId: 'c1' })).toBeNull()
    expect(chaveParcela({ descricao: 'Loja 2/5' })).toBeNull()
  })
  it('descrição enorme cabe no limite do banco', () => {
    const k = chaveParcela({ descricao: `${'x'.repeat(400)} 1/3`, contaId: '11111111-1111-4111-8111-111111111111' })
    expect((k ?? '').length).toBeLessThanOrEqual(200)
  })
})

describe('podeMarcarProjeto', () => {
  it('só gasto e estorno', () => {
    expect(podeMarcarProjeto('gasto')).toBe(true)
    expect(podeMarcarProjeto('estorno')).toBe(true)
    for (const x of ['entrada', 'pagamento_fatura', 'transferencia_propria', 'investimento'] as const) expect(podeMarcarProjeto(x)).toBe(false)
  })
})

describe('gastosDoProjeto', () => {
  const lista = [
    t({ valor: -100, projeto: { projetoId: P, itemId: 'piso' }, data: '2026-11-05T15:00:00.000Z' }),
    t({ valor: -250.5, projeto: { projetoId: P, itemId: 'piso' }, data: '2026-12-02T15:00:00.000Z' }),
    t({ valor: -80, projeto: { projetoId: P, itemId: null }, data: '2026-11-20T15:00:00.000Z' }),
    t({ valor: -999, projeto: { projetoId: 'outro', itemId: null } }), // de outro projeto
    t({ valor: -50 }), // sem marca
    t({ valor: 5000, tipo: 'CREDIT', categoria: null, descricao: 'Salário', projeto: { projetoId: P, itemId: null } }), // entrada: não conta
  ]
  const g = gastosDoProjeto(lista, P)

  it('soma só as compras deste projeto, por item e sem item', () => {
    expect(g.total).toBe(430.5)
    expect(g.porItem).toEqual({ piso: 350.5 })
    expect(g.semItem).toBe(80)
    expect(g.compras).toHaveLength(3)
  })
  it('separa por mês, do mais antigo ao mais novo', () => {
    expect(g.porMes).toEqual([{ mes: '2026-11', valor: 180 }, { mes: '2026-12', valor: 250.5 }])
  })
  it('compras mais recentes primeiro', () => {
    expect(g.compras.map((c) => c.data.slice(0, 10))).toEqual(['2026-12-02', '2026-11-20', '2026-11-05'])
  })
  it('estorno no cartão abate o gasto', () => {
    const r = gastosDoProjeto([
      t({ contaTipo: 'CREDIT', valor: 300, projeto: { projetoId: P, itemId: null } }), // compra
      t({ contaTipo: 'CREDIT', valor: -50, projeto: { projetoId: P, itemId: null } }), // estorno
    ], P)
    expect(r.total).toBe(250)
  })
  it('no cartão, o mês é o da fatura (com a configuração do cartão)', () => {
    // Fecha dia 30, vence dia 7: compra de 05/11 entra na fatura que vence em dezembro.
    const r = gastosDoProjeto([t({ contaTipo: 'CREDIT', valor: 120, data: '2026-11-05T15:00:00.000Z', projeto: { projetoId: P, itemId: null } })], P, [], { fechamento: 30, vencimento: 7 })
    expect(r.porMes).toEqual([{ mes: '2026-12', valor: 120 }])
    const sem = gastosDoProjeto([t({ contaTipo: 'CREDIT', valor: 120, data: '2026-11-05T15:00:00.000Z', projeto: { projetoId: P, itemId: null } })], P)
    expect(sem.porMes).toEqual([{ mes: '2026-11', valor: 120 }])
  })
  it('sem compras marcadas, tudo zero', () => {
    expect(gastosDoProjeto([t({})], P)).toEqual({ total: 0, porItem: {}, semItem: 0, porMes: [], compras: [] })
  })
})

describe('previstoXGasto', () => {
  const itens = [{ id: 'piso', projetoId: P, nome: 'Piso' }, { id: 'tinta', projetoId: P, nome: 'Tinta' }]
  const orc = montarOrcamento(itens, [
    { itemId: 'piso', mes: '2026-11', valor: 300 },
    { itemId: 'piso', mes: '2026-12', valor: 200 },
    { itemId: 'tinta', mes: '2026-11', valor: 100 },
  ])
  const gastos = gastosDoProjeto([
    t({ valor: -350.5, projeto: { projetoId: P, itemId: 'piso' } }),
    t({ valor: -130, projeto: { projetoId: P, itemId: 'tinta' } }),
    t({ valor: -80, projeto: { projetoId: P, itemId: null } }),
  ], P)
  const r = previstoXGasto(orc, gastos)

  it('por item: previsto, gasto e o que falta (negativo = passou)', () => {
    expect(r.linhas).toEqual([
      { id: 'piso', nome: 'Piso', previsto: 500, gasto: 350.5, falta: 149.5 },
      { id: 'tinta', nome: 'Tinta', previsto: 100, gasto: 130, falta: -30 },
    ])
  })
  it('no total, o gasto sem item entra e aparece à parte', () => {
    expect(r).toMatchObject({ previsto: 600, gasto: 560.5, falta: 39.5, semItem: 80 })
  })
  it('sem nenhum gasto marcado, falta tudo', () => {
    expect(previstoXGasto(orc, gastosDoProjeto([], P))).toMatchObject({ previsto: 600, gasto: 0, falta: 600, semItem: 0 })
  })
})

describe('comprasSemProjeto', () => {
  const lista = [
    t({ id: 'a', descricao: 'Mercado', valor: -50, data: '2026-11-01T15:00:00.000Z' }),
    t({ id: 'b', descricao: 'Loja 2/5', valor: -80, data: '2026-11-20T15:00:00.000Z' }),
    t({ id: 'c', valor: -30, projeto: { projetoId: P, itemId: null } }), // já é de projeto
    t({ id: 'd', descricao: 'Salário', valor: 3000, tipo: 'CREDIT', categoria: null }), // entrada
  ]
  it('traz só gastos sem projeto, do mais novo ao mais antigo', () => {
    expect(comprasSemProjeto(lista).map((c) => c.id)).toEqual(['b', 'a'])
  })
  it('indica se a compra é parcelada', () => {
    expect(comprasSemProjeto(lista).map((c) => c.parcelada)).toEqual([true, false])
  })
  it('respeita o limite', () => {
    expect(comprasSemProjeto(lista, [], 1)).toHaveLength(1)
  })
})
