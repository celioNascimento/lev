import { describe, expect, it } from 'vitest'
import { separarNovas } from './duplicadas'
import type { LinhaImportada } from './tipos'

const l = (data: string, valor: number, idExterno: string | null = null): LinhaImportada => ({ data, valor, descricao: 'x', idExterno })

describe('separarNovas', () => {
  it('reconhece o que já existe pelo dia e valor', () => {
    const r = separarNovas([l('2026-09-01', -50), l('2026-08-04', -50)], [{ data: '2026-09-01', valor: -50 }])
    expect(r.repetidas).toHaveLength(1)
    expect(r.novas.map((x) => x.data)).toEqual(['2026-08-04'])
  })
  it('duas compras iguais no mesmo dia: só uma já existe, a outra é nova', () => {
    const r = separarNovas([l('2026-10-01', 8), l('2026-10-01', 8)], [{ data: '2026-10-01', valor: 8 }])
    expect(r.repetidas).toHaveLength(1)
    expect(r.novas).toHaveLength(1)
  })
  it('sem tolerância, dia vizinho não conta; com tolerância de 1 dia, conta', () => {
    const ex = [{ data: '2026-10-27', valor: 34.83 }]
    expect(separarNovas([l('2026-10-28', 34.83)], ex, 0).novas).toHaveLength(1)
    expect(separarNovas([l('2026-10-28', 34.83)], ex, 1).repetidas).toHaveLength(1)
  })
  it('prefere o mesmo dia ao dia vizinho', () => {
    const ex = [{ data: '2026-10-27', valor: 8 }, { data: '2026-10-28', valor: 8 }]
    const r = separarNovas([l('2026-10-28', 8)], ex, 1)
    expect(r.repetidas).toHaveLength(1)
    expect(r.novas).toHaveLength(0)
  })
  it('entrada e saída do mesmo valor não se confundem', () => {
    const r = separarNovas([l('2026-03-14', 1165), l('2026-03-14', -1165)], [{ data: '2026-03-14', valor: 1165 }])
    expect(r.novas.map((x) => x.valor)).toEqual([-1165])
  })
  it('importar duas vezes o mesmo arquivo não duplica (identificador do banco)', () => {
    const arq = [l('2026-08-04', -5, 'a'), l('2026-08-05', -5, 'b')]
    const jaImportado = arq.map((x) => ({ data: x.data, valor: x.valor, idExterno: x.idExterno }))
    expect(separarNovas(arq, jaImportado).novas).toHaveLength(0)
  })
})
