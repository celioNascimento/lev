import { describe, expect, it } from 'vitest'
import { CHAVE_TEMA, ehEscuro, lerTema, SCRIPT_TEMA, TEMAS } from './tema'

describe('tema', () => {
  it('lê só valores conhecidos; o resto vira automático', () => {
    expect(lerTema('claro')).toBe('claro')
    expect(lerTema('escuro')).toBe('escuro')
    expect(lerTema('auto')).toBe('auto')
    expect(lerTema(null)).toBe('auto')
    expect(lerTema(undefined)).toBe('auto')
    expect(lerTema('roxo')).toBe('auto')
  })

  it('automático segue o aparelho; claro e escuro ignoram o aparelho', () => {
    expect(ehEscuro('auto', true)).toBe(true)
    expect(ehEscuro('auto', false)).toBe(false)
    expect(ehEscuro('claro', true)).toBe(false)
    expect(ehEscuro('escuro', false)).toBe(true)
  })

  it('oferece os três temas, começando pelo automático', () => {
    expect(TEMAS.map((t) => t.valor)).toEqual(['auto', 'claro', 'escuro'])
  })

  it('o script do <head> usa a mesma chave e a classe "dark"', () => {
    expect(SCRIPT_TEMA).toContain(CHAVE_TEMA)
    expect(SCRIPT_TEMA).toContain("classList.toggle('dark'")
  })
})
