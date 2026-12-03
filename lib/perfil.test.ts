import { describe, expect, it } from 'vitest'
import { NOME_MAX, validarNomePessoa } from './perfil'

describe('validarNomePessoa', () => {
  it('aceita um nome e limpa espaços de sobra', () => {
    expect(validarNomePessoa('  Célio   Nascimento ')).toEqual({ ok: true, nome: 'Célio Nascimento' })
  })
  it('aceita acentos e o tamanho máximo, mas não além dele', () => {
    expect(validarNomePessoa('á'.repeat(NOME_MAX)).ok).toBe(true)
    expect(validarNomePessoa('á'.repeat(NOME_MAX + 1))).toEqual({ ok: false, erro: `Use até ${NOME_MAX} letras.` })
  })
  it('recusa vazio, só espaços e o que não é texto', () => {
    for (const v of ['', '   ', null, undefined, 42, {}]) expect(validarNomePessoa(v).ok, String(v)).toBe(false)
  })
  it('recusa quebra de linha e outros caracteres de controle', () => {
    expect(validarNomePessoa('Ana\nBia').ok).toBe(false)
    expect(validarNomePessoa('Ana\u0000').ok).toBe(false)
  })
})
