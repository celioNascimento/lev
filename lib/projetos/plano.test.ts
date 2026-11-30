import { describe, expect, it } from 'vitest'
import { montarOrcamento } from './orcamento'
import { montarPlano } from './plano'

const itens = [{ id: 'i1', projetoId: 'p', nome: 'Pintura' }, { id: 'i2', projetoId: 'p', nome: 'Piso' }]
const previstos = [{ itemId: 'i1', mes: '2027-02', valor: 800 }, { itemId: 'i1', mes: '2027-01', valor: 1200 }, { itemId: 'i2', mes: '2027-02', valor: 2000 }]

describe('montarPlano', () => {
  it('um cartão por mês, em ordem, com total e itens do mês', () => {
    const plano = montarPlano(montarOrcamento(itens, previstos), [])
    expect(plano.map((c) => c.mes)).toEqual(['2027-01', '2027-02'])
    expect(plano[1]).toEqual({ mes: '2027-02', total: 2800, itens: [{ nome: 'Pintura', valor: 800 }, { nome: 'Piso', valor: 2000 }], nota: '' })
  })
  it('junta a nota ao mês e cria mês só com nota (total zero)', () => {
    const notas = [{ projetoId: 'p', mes: '2027-01', nota: 'Comprar o piso' }, { projetoId: 'p', mes: '2026-12', nota: 'Pesquisar preços' }]
    const plano = montarPlano(montarOrcamento(itens, previstos), notas)
    expect(plano.map((c) => c.mes)).toEqual(['2026-12', '2027-01', '2027-02'])
    expect(plano[0]).toEqual({ mes: '2026-12', total: 0, itens: [], nota: 'Pesquisar preços' })
    expect(plano[1].nota).toBe('Comprar o piso')
  })
  it('projeto vazio não tem meses', () => {
    expect(montarPlano(montarOrcamento([], []), [])).toEqual([])
  })
})
