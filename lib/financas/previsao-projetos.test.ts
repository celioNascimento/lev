import { describe, expect, it } from 'vitest'
import { projetosDoMes, type ProjetoPlanejado } from './previsao-projetos'

const obra: ProjetoPlanejado = {
  id: 'p1',
  nome: 'Reforma',
  itens: [
    { id: 'pintura', previsto: { '2026-12': 2000, '2027-01': 500 } },
    { id: 'piso', previsto: { '2026-12': 1000 } },
  ],
}

describe('projetosDoMes', () => {
  it('sem compras marcadas, falta o previsto inteiro do mês', () => {
    const r = projetosDoMes([obra], [], '2026-12')
    expect(r.total).toBe(3000)
    expect(r.porProjeto).toEqual([{ projetoId: 'p1', nome: 'Reforma', previsto: 3000, jaGasto: 0, falta: 3000 }])
  })

  it('desconta por item: passar do previsto em um item não esconde o que falta de outro', () => {
    const r = projetosDoMes([obra], [{ projetoId: 'p1', itemId: 'pintura', valor: 2500 }], '2026-12')
    expect(r.total).toBe(1000) // pintura 0 (estourou) + piso 1.000
    expect(r.porProjeto[0]).toMatchObject({ previsto: 3000, jaGasto: 2500, falta: 1000 })
  })

  it('compra sem item não desconta nenhum previsto', () => {
    const r = projetosDoMes([obra], [{ projetoId: 'p1', itemId: null, valor: 800 }], '2026-12')
    expect(r.total).toBe(3000)
    expect(r.porProjeto[0].jaGasto).toBe(0)
  })

  it('compra de outro projeto ou de item de outro mês não desconta', () => {
    const r = projetosDoMes([obra], [{ projetoId: 'p2', itemId: 'pintura', valor: 500 }, { projetoId: 'p1', itemId: 'outro', valor: 500 }], '2026-12')
    expect(r.total).toBe(3000)
  })

  it('estorno marcado diminui o gasto e aumenta o que falta', () => {
    const r = projetosDoMes([obra], [{ projetoId: 'p1', itemId: 'piso', valor: 600 }, { projetoId: 'p1', itemId: 'piso', valor: -100 }], '2026-12')
    expect(r.total).toBe(2500) // pintura 2.000 + piso 500
  })

  it('mês sem previsto não aparece', () => {
    const r = projetosDoMes([obra], [], '2027-03')
    expect(r).toEqual({ total: 0, porProjeto: [] })
  })

  it('soma vários projetos e ordena pelo que mais falta', () => {
    const viagem: ProjetoPlanejado = { id: 'p3', nome: 'Viagem', itens: [{ id: 'hotel', previsto: { '2026-12': 4000 } }] }
    const r = projetosDoMes([obra, viagem], [], '2026-12')
    expect(r.total).toBe(7000)
    expect(r.porProjeto.map((p) => p.nome)).toEqual(['Viagem', 'Reforma'])
  })

  it('não erra em centavos', () => {
    const p: ProjetoPlanejado = { id: 'p', nome: 'X', itens: [{ id: 'i', previsto: { '2026-12': 0.3 } }] }
    expect(projetosDoMes([p], [{ projetoId: 'p', itemId: 'i', valor: 0.1 }], '2026-12').total).toBe(0.2)
  })
})
