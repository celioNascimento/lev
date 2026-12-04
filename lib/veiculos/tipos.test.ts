import { describe, expect, it } from 'vitest'
import { descricaoDoVeiculo, ehCombustivel, ehTipoVeiculo, formatarPlaca, separarVeiculos } from './tipos'

describe('descricaoDoVeiculo', () => {
  it('junta marca, modelo e ano com o que existir', () => {
    expect(descricaoDoVeiculo({ marca: 'Fiat', modelo: 'Argo', ano: 2021 })).toBe('Fiat Argo · 2021')
    expect(descricaoDoVeiculo({ marca: null, modelo: 'Argo', ano: null })).toBe('Argo')
    expect(descricaoDoVeiculo({ marca: null, modelo: null, ano: 2019 })).toBe('2019')
    expect(descricaoDoVeiculo({ marca: null, modelo: null, ano: null })).toBe('')
  })
})

describe('formatarPlaca', () => {
  it('põe o traço só no modelo antigo', () => {
    expect(formatarPlaca('ABC1234')).toBe('ABC-1234')
    expect(formatarPlaca('ABC1D23')).toBe('ABC1D23')
  })
})

describe('guardas', () => {
  it('reconhecem só os valores válidos', () => {
    expect(ehTipoVeiculo('carro')).toBe(true)
    expect(ehTipoVeiculo('caminhao')).toBe(false)
    expect(ehCombustivel('flex')).toBe(true)
    expect(ehCombustivel('agua')).toBe(false)
  })
})

describe('separarVeiculos', () => {
  it('separa ativos e arquivados mantendo a ordem', () => {
    const lista = [
      { veiculo: { arquivado: false }, n: 1 },
      { veiculo: { arquivado: true }, n: 2 },
      { veiculo: { arquivado: false }, n: 3 },
    ]
    const r = separarVeiculos(lista)
    expect(r.ativos.map((v) => v.n)).toEqual([1, 3])
    expect(r.arquivados.map((v) => v.n)).toEqual([2])
  })
})
