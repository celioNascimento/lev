import { describe, expect, it } from 'vitest'
import { montarAnalise } from '@/lib/analises/analise'
import { analiseParaOMuse } from './analise'
import { CAMPOS_DO_MUSE } from './lista-branca'

const analise = montarAnalise({
  hoje: '2026-12-13',
  tetos: [{ grupo: 'Mercado', sub: null, teto: 800, gasto: 900 }],
  atual: [{ grupo: 'Mercado', sub: null, total: 720 }],
  anterior: [{ grupo: 'Mercado', sub: null, total: 600 }],
  contas: [{ nome: 'Luz', valor: 100, vencimento: '2026-12-10', situacao: 'atrasada' }],
  agenda: [{ tipo: 'compromisso', titulo: 'Dentista', dia: '2026-12-14', hora: '09:00' }],
  sobraDoMes: -5,
})

describe('analiseParaOMuse', () => {
  it('as soluções (só da tela) não saem para o Muse', () => {
    const com = montarAnalise({ hoje: '2026-12-14', tetos: [{ grupo: 'Mercado', sub: null, teto: 900, gasto: 700 }], atual: [], anterior: [], contas: [], agenda: [], sobraDoMes: 0 })
    expect(com.solucoes.length).toBeGreaterThan(0)
    expect(Object.keys(analiseParaOMuse(com))).not.toContain('solucoes')
    expect(JSON.stringify(analiseParaOMuse(com))).not.toContain('passa do teto por volta')
  })
  it('cada peça sai só com os campos da lista branca', () => {
    const r = analiseParaOMuse(analise) as Record<string, Record<string, unknown>[] | unknown>
    expect(Object.keys(r).sort()).toEqual([...CAMPOS_DO_MUSE.analise, 'atencao', 'comparativo', 'proximosDias', 'frases'].sort())
    for (const i of r.atencao as Record<string, unknown>[]) expect(Object.keys(i).sort()).toEqual([...CAMPOS_DO_MUSE['analise-atencao']].sort())
    for (const i of r.comparativo as Record<string, unknown>[]) expect(Object.keys(i).sort()).toEqual([...CAMPOS_DO_MUSE['analise-comparativo']].sort())
    for (const i of r.proximosDias as Record<string, unknown>[]) expect(Object.keys(i).sort()).toEqual([...CAMPOS_DO_MUSE['analise-proximos']].sort())
    for (const i of r.frases as Record<string, unknown>[]) expect(Object.keys(i)).toEqual(['texto'])
  })
  it('traz os números da análise, sem alterar', () => {
    const r = analiseParaOMuse(analise)
    expect(r).toMatchObject({ hoje: '2026-12-13', mes: '2026-12', mesAnterior: '2026-11', ateODia: 13 })
    expect(r.comparativo).toEqual([{ grupo: 'Mercado', atual: 720, anterior: 600, diferenca: 120, variacaoPercentual: 20 }])
    expect((r.atencao as { titulo: string }[]).map((p) => p.titulo)).toEqual(['A sobra do mês está negativa', 'Luz: atrasada', 'Mercado: passou do teto'])
  })
  it('um campo extra que escapar da análise é descartado', () => {
    const suja = { ...analise, atencao: [{ ...analise.atencao[0], userId: 'abc', href: '/contas' }], proximosDias: [{ ...analise.proximosDias[0], casaId: 'x' }] } as unknown as typeof analise
    const r = analiseParaOMuse(suja) as { atencao: Record<string, unknown>[]; proximosDias: Record<string, unknown>[] }
    expect(r.atencao[0]).not.toHaveProperty('userId')
    expect(r.atencao[0]).not.toHaveProperty('href')
    expect(r.proximosDias[0]).not.toHaveProperty('casaId')
  })
})
