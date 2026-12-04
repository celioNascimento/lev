import { describe, expect, it } from 'vitest'
import { montarManutencao } from './manutencao-tela'
import type { ItemFeito, Plano } from './manutencao'

const oleo: Plano = { id: 'p1', nome: 'Óleo e filtro', aCadaKm: 10000, aCadaMeses: 12 }
const item = (o: Partial<ItemFeito>): ItemFeito => ({ id: 'i', servicoId: 's1', planoId: 'p1', descricao: 'Óleo e filtro', data: '2026-05-10', km: 40000, gastoId: null, ...o })

describe('montarManutencao', () => {
  it('traz o status do item, o serviço com valor e tira das sugestões o que já virou item', () => {
    const m = montarManutencao({ planos: [oleo], itens: [item({ gastoId: 'g1' })], tipo: 'carro', kmAtual: 49500, hoje: '2026-06-10', valorPorGasto: new Map([['g1', 350]]) })
    expect(m.planos[0]).toMatchObject({ id: 'p1', estado: 'perto', texto: 'Faltam 500 km', ultimaData: '2026-05-10', ultimoKm: 40000 })
    expect(m.servicos).toEqual([{ servicoId: 's1', data: '2026-05-10', km: 40000, itens: ['Óleo e filtro'], valor: 350 }])
    expect(m.sugestoes.some((s) => s.nome === 'Óleo e filtro')).toBe(false)
    expect(m.sugestoes.some((s) => s.nome === 'Pneus')).toBe(true)
    expect(m.atencao).toBe(1)
  })
  it('sem itens, mostra a lista toda do tipo e nenhum aviso', () => {
    const m = montarManutencao({ planos: [], itens: [], tipo: 'moto', kmAtual: null, hoje: '2026-06-10', valorPorGasto: new Map() })
    expect(m.planos).toEqual([])
    expect(m.sugestoes.map((s) => s.nome)).toContain('Corrente e relação')
    expect(m.atencao).toBe(0)
  })
})
