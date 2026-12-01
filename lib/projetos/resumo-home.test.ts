import { describe, expect, it } from 'vitest'
import type { TransacaoBruta } from '@/lib/financas/tipos'
import { resumoProjetosHome } from './resumo-home'
import type { ItemProjeto, PrevistoItem, Projeto } from './tipos'

const projeto = (o: Partial<Projeto>): Projeto => ({ id: 'p1', nome: 'Reforma', tipo: 'obra', status: 'andando', observacao: null, ...o })
const item = (id: string, projetoId = 'p1'): ItemProjeto => ({ id, projetoId, nome: id })
const itens = [item('pintura'), item('piso')]
const previstos: PrevistoItem[] = [
  { itemId: 'pintura', mes: '2026-12', valor: 2000 },
  { itemId: 'pintura', mes: '2027-01', valor: 500 },
  { itemId: 'piso', mes: '2026-12', valor: 1000 },
]
const compra = (itemId: string | null, valor: number, data = '2026-12-05T15:00:00Z'): TransacaoBruta => ({
  id: `t${Math.random()}`, descricao: 'LOJA', valor: -valor, tipo: 'DEBIT', data, categoria: 'Shopping', contaTipo: 'BANK', projeto: { projetoId: 'p1', itemId },
})

describe('resumoProjetosHome', () => {
  it('só projetos planejando e andando aparecem', () => {
    const r = resumoProjetosHome({ projetos: [projeto({}), projeto({ id: 'p2', status: 'concluido' }), projeto({ id: 'p3', status: 'cancelado' }), projeto({ id: 'p4', status: 'planejando' })], itens, previstos, transacoes: [], mes: '2026-12' })
    expect(r.projetos.map((p) => p.id)).toEqual(['p1', 'p4'])
  })

  it('mostra previsto, gasto e o que falta do projeto inteiro', () => {
    const r = resumoProjetosHome({ projetos: [projeto({})], itens, previstos, transacoes: [compra('pintura', 800), compra('piso', 200, '2026-11-20T15:00:00Z')], mes: '2026-12' })
    expect(r.projetos[0]).toEqual({ id: 'p1', nome: 'Reforma', previsto: 3500, gasto: 1000, falta: 2500 })
  })

  it('falta no mês: por item, nunca negativo, só o mês de hoje', () => {
    const r = resumoProjetosHome({ projetos: [projeto({})], itens, previstos, transacoes: [compra('pintura', 2500), compra('piso', 300, '2026-11-20T15:00:00Z')], mes: '2026-12' })
    // pintura estourou (0) + piso 1.000 (a compra de piso foi em novembro)
    expect(r.faltaNoMes).toBe(1000)
  })

  it('compra sem item não abate o previsto do mês, mas conta no gasto do projeto', () => {
    const r = resumoProjetosHome({ projetos: [projeto({})], itens, previstos, transacoes: [compra(null, 400)], mes: '2026-12' })
    expect(r.faltaNoMes).toBe(3000)
    expect(r.projetos[0].gasto).toBe(400)
  })

  it('projeto que passou do previsto mostra falta negativa', () => {
    const r = resumoProjetosHome({ projetos: [projeto({})], itens: [item('piso')], previstos: [{ itemId: 'piso', mes: '2026-12', valor: 100 }], transacoes: [compra('piso', 150)], mes: '2026-12' })
    expect(r.projetos[0].falta).toBe(-50)
    expect(r.faltaNoMes).toBe(0)
  })

  it('sem projetos, nada a mostrar', () => {
    expect(resumoProjetosHome({ projetos: [], itens: [], previstos: [], transacoes: [], mes: '2026-12' })).toEqual({ projetos: [], faltaNoMes: 0 })
  })
})
