import { describe, expect, it } from 'vitest'
import { avisoDeEstouro, eventosDeOrcamento, linhaDoResumoDeOrcamento } from './avisos-orcamento'

// Dados inventados; nada de valores reais no repositório.
const base = { casaId: 'c1', mes: '2026-12' }
const f = (grupo: string, total: number, sub: string | null = null) => ({ grupo, sub, total })
const tetos = (orcamentos: Record<string, number>, orcamentosSub: Record<string, Record<string, number>> = {}) => ({ orcamentos, orcamentosSub })

describe('eventosDeOrcamento', () => {
  it('abaixo de 80% não avisa; 80% é perto; 100% é estourou', () => {
    const ev = eventosDeOrcamento({ ...base, folhas: [f('Mercado', 79), f('Lazer', 80), f('Casa', 100)], tetos: tetos({ Mercado: 100, Lazer: 100, Casa: 100 }) })
    expect(ev.map((e) => [e.grupo, e.tipo])).toEqual([['Casa', 'estourou'], ['Lazer', 'perto']])
  })

  it('quem passou de 100% gera só "estourou", sem "perto"', () => {
    const ev = eventosDeOrcamento({ ...base, folhas: [f('Mercado', 150)], tetos: tetos({ Mercado: 100 }) })
    expect(ev).toHaveLength(1)
    expect(ev[0]).toMatchObject({ tipo: 'estourou', percentual: 150, gasto: 150, teto: 100 })
  })

  it('sem gasto, sem teto ou com teto zero não avisa', () => {
    expect(eventosDeOrcamento({ ...base, folhas: [], tetos: tetos({ Mercado: 100 }) })).toEqual([])
    expect(eventosDeOrcamento({ ...base, folhas: [f('Mercado', 50)], tetos: tetos({}) })).toEqual([])
    expect(eventosDeOrcamento({ ...base, folhas: [f('Mercado', 50)], tetos: tetos({ Mercado: 0 }) })).toEqual([])
  })

  it('a categoria soma as folhas, e a subcategoria só as dela', () => {
    const folhas = [f('Casa', 60, 'Luz'), f('Casa', 50, 'Água'), f('Casa', 10)]
    const ev = eventosDeOrcamento({ ...base, folhas, tetos: tetos({ Casa: 120 }, { Casa: { Luz: 100 } }) })
    expect(ev.map((e) => [e.grupo, e.sub, e.tipo])).toEqual([['Casa', null, 'estourou']])
  })

  it('subcategoria e categoria no mesmo limiar: fica só a subcategoria', () => {
    const folhas = [f('Casa', 150, 'Luz')]
    const ev = eventosDeOrcamento({ ...base, folhas, tetos: tetos({ Casa: 100 }, { Casa: { Luz: 100 } }) })
    expect(ev.map((e) => [e.grupo, e.sub, e.tipo])).toEqual([['Casa', 'Luz', 'estourou']])
  })

  it('limiares diferentes não se escondem: sub perto e categoria estourou geram os dois', () => {
    const folhas = [f('Casa', 90, 'Luz'), f('Casa', 40, 'Água')]
    const ev = eventosDeOrcamento({ ...base, folhas, tetos: tetos({ Casa: 100 }, { Casa: { Luz: 100 } }) })
    expect(ev.map((e) => [e.sub, e.tipo]).sort()).toEqual([[null, 'estourou'], ['Luz', 'perto']].sort())
  })

  it('a chave muda com o mês, com a casa e com o teto (teto novo reinicia o aviso)', () => {
    const um = (o: { casaId?: string; mes?: string; teto?: number }) => eventosDeOrcamento({ casaId: o.casaId ?? 'c1', mes: o.mes ?? '2026-12', folhas: [f('Mercado', 900)], tetos: tetos({ Mercado: o.teto ?? 500 }) })[0].chave
    const original = um({})
    expect(um({})).toBe(original)
    expect(new Set([original, um({ mes: '2027-01' }), um({ casaId: 'c2' }), um({ teto: 600 })]).size).toBe(4)
    expect(original.startsWith('cartao:orc:')).toBe(true)
  })
})

describe('textos', () => {
  const um = eventosDeOrcamento({ ...base, folhas: [f('Mercado', 820)], tetos: tetos({ Mercado: 800 }) })

  it('um estouro: com valor mostra gasto e teto; sem valor só o nome', () => {
    expect(avisoDeEstouro(um, true)).toMatchObject({ titulo: 'Orçamento estourou', url: '/contas/orcamentos' })
    expect(avisoDeEstouro(um, true)!.corpo).toMatch(/^Mercado: R\$.*820,00 de R\$.*800,00$/)
    expect(avisoDeEstouro(um, false)!.corpo).toBe('Mercado')
  })

  it('vários estouros viram um aviso só, sem valores, com no máximo 3 nomes', () => {
    const folhas = ['A', 'B', 'C', 'D', 'E'].map((g) => f(g, 200))
    const ev = eventosDeOrcamento({ ...base, folhas, tetos: tetos({ A: 100, B: 100, C: 100, D: 100, E: 100 }) })
    const aviso = avisoDeEstouro(ev, true)!
    expect(aviso.titulo).toBe('5 orçamentos estouraram')
    expect(aviso.corpo).toBe('A, B, C e mais 2')
  })

  it('subcategoria aparece como "Categoria › Sub"', () => {
    const ev = eventosDeOrcamento({ ...base, folhas: [f('Casa', 120, 'Luz')], tetos: tetos({}, { Casa: { Luz: 100 } }) })
    expect(avisoDeEstouro(ev, false)!.corpo).toBe('Casa › Luz')
  })

  it('sem estouro não há aviso; perto vira uma frase só para o resumo', () => {
    const perto = eventosDeOrcamento({ ...base, folhas: [f('Mercado', 85), f('Lazer', 90)], tetos: tetos({ Mercado: 100, Lazer: 100 }) })
    expect(avisoDeEstouro(perto, true)).toBeNull()
    expect(linhaDoResumoDeOrcamento(perto)).toBe('Orçamento perto do teto: Lazer 90%, Mercado 85%')
    expect(linhaDoResumoDeOrcamento(um)).toBeNull()
  })
})
