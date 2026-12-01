import { describe, expect, it } from 'vitest'
import { projetosParaPrevisao } from './previsao'
import type { ItemProjeto, PrevistoItem, Projeto } from './tipos'

const projeto = (o: Partial<Projeto>): Projeto => ({ id: 'p1', nome: 'Reforma', tipo: 'obra', status: 'andando', observacao: null, ...o })
const item = (id: string, projetoId = 'p1'): ItemProjeto => ({ id, projetoId, nome: id })

describe('projetosParaPrevisao', () => {
  it('só planejando e andando entram', () => {
    const projetos = [projeto({ id: 'a', status: 'planejando' }), projeto({ id: 'b', status: 'andando' }), projeto({ id: 'c', status: 'concluido' }), projeto({ id: 'd', status: 'cancelado' })]
    expect(projetosParaPrevisao(projetos, [], []).map((p) => p.id)).toEqual(['a', 'b'])
  })

  it('junta o previsto de cada item por mês', () => {
    const previstos: PrevistoItem[] = [
      { itemId: 'pintura', mes: '2026-12', valor: 2000 },
      { itemId: 'pintura', mes: '2027-01', valor: 500 },
      { itemId: 'piso', mes: '2026-12', valor: 1000 },
    ]
    const [r] = projetosParaPrevisao([projeto({})], [item('pintura'), item('piso')], previstos)
    expect(r.itens).toEqual([
      { id: 'pintura', previsto: { '2026-12': 2000, '2027-01': 500 } },
      { id: 'piso', previsto: { '2026-12': 1000 } },
    ])
  })

  it('item sem previsto fica com mapa vazio; item de outro projeto não entra', () => {
    const [r] = projetosParaPrevisao([projeto({})], [item('a'), item('b', 'outro')], [])
    expect(r.itens).toEqual([{ id: 'a', previsto: {} }])
  })
})
