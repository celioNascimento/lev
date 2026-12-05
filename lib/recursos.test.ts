import { describe, expect, it } from 'vitest'
import { conexaoBancariaLigada } from './recursos'

describe('conexaoBancariaLigada', () => {
  it('sem a variável, fica ligada (nada muda para quem já usa)', () => {
    expect(conexaoBancariaLigada(undefined)).toBe(true)
    expect(conexaoBancariaLigada('')).toBe(true)
  })
  it('só "desligada" desliga, sem se importar com maiúsculas e espaços', () => {
    expect(conexaoBancariaLigada('desligada')).toBe(false)
    expect(conexaoBancariaLigada('  Desligada ')).toBe(false)
  })
  it('um valor qualquer não desliga por engano', () => {
    expect(conexaoBancariaLigada('ligada')).toBe(true)
    expect(conexaoBancariaLigada('false')).toBe(true)
  })
})
