import { describe, expect, it } from 'vitest'
import { montarOrcamento, totalPrevistoPorProjeto } from './orcamento'
import type { ItemProjeto, PrevistoItem } from './tipos'

const itens: ItemProjeto[] = [
  { id: 'i1', projetoId: 'p1', nome: 'Pintura' },
  { id: 'i2', projetoId: 'p1', nome: 'Piso' },
  { id: 'i3', projetoId: 'p2', nome: 'Passagens' },
]
const previstos: PrevistoItem[] = [
  { itemId: 'i1', mes: '2027-02', valor: 800.1 },
  { itemId: 'i1', mes: '2027-01', valor: 1200.2 },
  { itemId: 'i2', mes: '2027-02', valor: 2000 },
  { itemId: 'i3', mes: '2027-03', valor: 3500 },
]

describe('montarOrcamento', () => {
  it('soma por item, por mês e no total, sem erro de centavos', () => {
    const o = montarOrcamento(itens.slice(0, 2), previstos)
    expect(o.itens[0]).toEqual({ id: 'i1', nome: 'Pintura', total: 2000.3, meses: [{ mes: '2027-01', valor: 1200.2 }, { mes: '2027-02', valor: 800.1 }], links: [], escolhido: 0, opcoesEscolhidas: 0 })
    expect(o.itens[1].total).toBe(2000)
    expect(o.porMes).toEqual([{ mes: '2027-01', valor: 1200.2 }, { mes: '2027-02', valor: 2800.1 }])
    expect(o.total).toBe(4000.3)
  })
  it('item sem previsto fica com total zero e o projeto vazio não quebra', () => {
    const o = montarOrcamento([{ id: 'x', projetoId: 'p', nome: 'Sem valor' }], [])
    expect(o.itens).toEqual([{ id: 'x', nome: 'Sem valor', total: 0, meses: [], links: [], escolhido: 0, opcoesEscolhidas: 0 }])
    expect(o.total).toBe(0)
    expect(montarOrcamento([], [])).toEqual({ itens: [], porMes: [], total: 0, totalEscolhido: 0, opcoesEscolhidas: 0 })
  })
  it('previsto de item que não está na lista é ignorado', () => {
    const o = montarOrcamento(itens.slice(0, 1), previstos)
    expect(o.total).toBe(2000.3)
  })
})

describe('links no orçamento', () => {
  it('cada item recebe só os links dele, na ordem em que vieram, sem somar o preço no previsto', () => {
    const links = [
      { id: 'l1', itemId: 'i2', titulo: 'Piso A', url: 'https://a.com', preco: 90, escolhido: false },
      { id: 'l2', itemId: 'i1', titulo: 'Tinta', url: 'https://b.com', preco: null, escolhido: false },
      { id: 'l3', itemId: 'i2', titulo: 'Piso B', url: 'https://c.com', preco: 120, escolhido: false },
    ]
    const o = montarOrcamento(itens.slice(0, 2), previstos, links)
    expect(o.itens[0].links.map((l) => l.id)).toEqual(['l2'])
    expect(o.itens[1].links.map((l) => l.id)).toEqual(['l1', 'l3'])
    expect(o.total).toBe(4000.3)
  })
})

describe('totalPrevistoPorProjeto', () => {
  it('soma o previsto dos itens de cada projeto', () => {
    const t = totalPrevistoPorProjeto(itens, previstos)
    expect(t.get('p1')).toBe(4000.3)
    expect(t.get('p2')).toBe(3500)
  })
  it('ignora previsto de item desconhecido', () => {
    expect(totalPrevistoPorProjeto(itens, [{ itemId: 'fantasma', mes: '2027-01', valor: 10 }]).size).toBe(0)
  })
})

describe('opções escolhidas (soma à parte do previsto)', () => {
  const link = (id: string, itemId: string, preco: number | null, escolhido: boolean) => ({ id, itemId, titulo: id, url: 'https://x.com/' + id, preco, escolhido })

  it('soma só as opções escolhidas, por item e no projeto, sem mexer no previsto', () => {
    const links = [link('a', 'i2', 90.1, true), link('b', 'i2', 120.2, true), link('c', 'i2', 999, false), link('d', 'i1', 50, true)]
    const o = montarOrcamento(itens.slice(0, 2), previstos, links)
    expect(o.itens[1].escolhido).toBe(210.3)
    expect(o.itens[1].opcoesEscolhidas).toBe(2)
    expect(o.itens[0].escolhido).toBe(50)
    expect(o.totalEscolhido).toBe(260.3)
    expect(o.opcoesEscolhidas).toBe(3)
    expect(o.total).toBe(4000.3)
  })

  it('sem nenhuma escolha, tudo é zero', () => {
    const o = montarOrcamento(itens.slice(0, 2), previstos, [link('a', 'i2', 90, false)])
    expect(o.totalEscolhido).toBe(0)
    expect(o.opcoesEscolhidas).toBe(0)
    expect(o.itens.every((i) => i.escolhido === 0 && i.opcoesEscolhidas === 0)).toBe(true)
  })

  it('opção escolhida sem preço não conta (nem na quantidade)', () => {
    const o = montarOrcamento(itens.slice(0, 2), previstos, [link('a', 'i2', null, true), link('b', 'i2', 10, true)])
    expect(o.itens[1].escolhido).toBe(10)
    expect(o.itens[1].opcoesEscolhidas).toBe(1)
  })

  it('soma em centavos, sem erro de ponto flutuante', () => {
    const o = montarOrcamento(itens.slice(0, 2), previstos, [link('a', 'i2', 0.1, true), link('b', 'i2', 0.2, true)])
    expect(o.totalEscolhido).toBe(0.3)
  })
})
