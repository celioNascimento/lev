import { describe, expect, it } from 'vitest'
import type { TransacaoBruta } from '@/lib/financas/tipos'
import { comprasLivres, descricaoDoLancamento, ehTipoGasto, subDoLancamento, tipoSugerido } from './gastos'

let n = 0
const t = (o: Partial<TransacaoBruta>): TransacaoBruta => ({ id: `t${++n}`, descricao: 'Compra', valor: -10, tipo: 'DEBIT', data: '2026-11-10T15:00:00.000Z', categoria: 'Groceries', contaTipo: 'BANK', ...o })

describe('tipoSugerido', () => {
  it('usa a subcategoria quando é Combustível ou Manutenção', () => {
    expect(tipoSugerido({ sub: 'Combustível', descricao: 'XYZ' })).toBe('combustivel')
    expect(tipoSugerido({ sub: 'Manutenção', descricao: 'XYZ' })).toBe('manutencao')
  })
  it('lê a descrição quando não há subcategoria útil', () => {
    expect(tipoSugerido({ sub: null, descricao: 'Posto Shell Centro' })).toBe('combustivel')
    expect(tipoSugerido({ sub: null, descricao: 'IPVA 2026 parcela 1/3' })).toBe('ipva')
    expect(tipoSugerido({ sub: null, descricao: 'Seguro Porto Auto' })).toBe('seguro')
  })
  it('sem pista, é "outros"', () => expect(tipoSugerido({ sub: null, descricao: 'Mercadinho' })).toBe('outros'))
})

describe('lançamento à mão', () => {
  it('descrição com o tipo e o apelido, e subcategoria só onde existe', () => {
    expect(descricaoDoLancamento('combustivel', 'Argo')).toBe('Combustível · Argo')
    expect(subDoLancamento('combustivel')).toBe('Combustível')
    expect(subDoLancamento('manutencao')).toBe('Manutenção')
    expect(subDoLancamento('ipva')).toBeNull()
  })
  it('reconhece só os tipos válidos', () => {
    expect(ehTipoGasto('seguro')).toBe(true)
    expect(ehTipoGasto('foguete')).toBe(false)
  })
})

describe('comprasLivres', () => {
  const veiculo = { veiculoId: 'v1', tipo: 'combustivel' as const, foraDaMedia: false, gastoId: 'g1' }
  it('só gastos sem marca de projeto nem de veículo, do mais novo para o mais antigo', () => {
    const lista = comprasLivres([
      t({ id: 'a', data: '2026-11-01T10:00:00.000Z' }),
      t({ id: 'b', data: '2026-11-20T10:00:00.000Z' }),
      t({ id: 'c', veiculo }),
      t({ id: 'd', projeto: { projetoId: 'p', itemId: null } }),
      t({ id: 'e', valor: 500, tipo: 'CREDIT' }),
    ])
    expect(lista.map((l) => l.id)).toEqual(['b', 'a'])
  })
})
