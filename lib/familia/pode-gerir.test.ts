import { describe, expect, it } from 'vitest'
import { podeGerirAFamilia } from './pode-gerir'

describe('podeGerirAFamilia', () => {
  it('adulto com permissão pode', () => expect(podeGerirAFamilia({ papel: 'adulto', podeGerir: true })).toBe(true))
  it('adulto sem permissão não pode', () => expect(podeGerirAFamilia({ papel: 'adulto', podeGerir: false })).toBe(false))
  it('filho e quadro não podem, mesmo com a marca', () => {
    expect(podeGerirAFamilia({ papel: 'filho', podeGerir: true })).toBe(false)
    expect(podeGerirAFamilia({ papel: 'quadro', podeGerir: true })).toBe(false)
  })
  it('sem família não pode', () => expect(podeGerirAFamilia(null)).toBe(false))
})
