import { describe, expect, it } from 'vitest'
import { estaForaDaMedia, resumoDaTag, sugestoesDoPeriodo, type Tag } from './tags'
import type { TransacaoBruta } from './tipos'

let n = 0
const t = (o: Partial<TransacaoBruta>): TransacaoBruta => ({
  id: `t${++n}`,
  descricao: 'Compra',
  valor: -10,
  tipo: 'DEBIT',
  data: '2026-11-20T15:00:00.000Z',
  categoria: 'Groceries',
  contaTipo: 'BANK',
  ...o,
})
const viagem: Tag = { id: 'v', nome: 'Viagem', foraDaMedia: true, inicio: '2026-11-20', fim: '2026-11-23' }

describe('sugestoesDoPeriodo', () => {
  const lista = [
    t({ id: 'a', descricao: 'Hotel', valor: -800, data: '2026-11-20T15:00:00.000Z' }),
    t({ id: 'b', descricao: 'Almoço', valor: -90, data: '2026-11-21T15:00:00.000Z', categoria: 'Eating out' }),
    t({ id: 'c', descricao: 'Fora do período', valor: -50, data: '2026-11-25T15:00:00.000Z' }),
    t({ id: 'd', descricao: 'Salário', valor: 5000, tipo: 'CREDIT', data: '2026-11-21T16:00:00.000Z', categoria: 'Salary' }),
    t({ id: 'e', descricao: 'Já marcada', valor: -30, data: '2026-11-22T15:00:00.000Z', tags: ['v'] }),
    t({ id: 'f', descricao: 'Cartão', valor: 120, tipo: 'DEBIT', contaTipo: 'CREDIT', data: '2026-11-23T15:00:00.000Z' }),
  ]
  it('lista só gastos do período que ainda não têm a tag, em ordem de data', () => {
    expect(sugestoesDoPeriodo(lista, viagem).map((c) => c.id)).toEqual(['a', 'b', 'f'])
  })
  it('inclui o primeiro e o último dia do período', () => {
    const ids = sugestoesDoPeriodo(lista, { ...viagem, inicio: '2026-11-21', fim: '2026-11-21' }).map((c) => c.id)
    expect(ids).toEqual(['b'])
  })
  it('tag sem período não sugere nada', () => {
    expect(sugestoesDoPeriodo(lista, { ...viagem, inicio: null, fim: null })).toEqual([])
  })
})

describe('resumoDaTag', () => {
  it('soma só gastos com a tag e agrupa por categoria', () => {
    const lista = [
      t({ id: 'a', valor: -800, tags: ['v'], categoria: 'Housing' }),
      t({ id: 'b', valor: -90, tags: ['v'], categoria: 'Eating out' }),
      t({ id: 'c', valor: -60, tags: ['v'], categoria: 'Eating out' }),
      t({ id: 'd', valor: -999 }), // sem tag
      t({ id: 'e', valor: 100, tipo: 'CREDIT', tags: ['v'], categoria: 'Salary' }), // entrada
    ]
    const r = resumoDaTag(lista, 'v')
    expect(r.total).toBe(950)
    expect(r.quantidade).toBe(3)
    expect(r.maior).toBe(800)
    expect(r.porGrupo.map((g) => g.grupo)).toEqual(['Casa e contas', 'Comer fora'])
    expect(r.porGrupo[1].total).toBe(150)
  })
})

describe('estaForaDaMedia', () => {
  it('é verdade se alguma tag da compra é fora da média', () => {
    const tags: Tag[] = [viagem, { id: 'x', nome: 'Presente', foraDaMedia: false, inicio: null, fim: null }]
    expect(estaForaDaMedia(['v'], tags)).toBe(true)
    expect(estaForaDaMedia(['x'], tags)).toBe(false)
    expect(estaForaDaMedia([], tags)).toBe(false)
  })
})
