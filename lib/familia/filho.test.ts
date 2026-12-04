import { describe, expect, it } from 'vitest'
import { gerarSenhaProvisoria, gerarSufixoDoLogin } from './codigo'
import { apelidoDoLogin, ehLoginInterno, loginDoFilho, precisaTrocarSenha, senhaDosBytes } from './filho'
import { TAMANHO_MINIMO_SENHA } from '@/lib/auth/senha'

describe('login do filho', () => {
  it('tira acento, espaço e símbolo', () => {
    expect(apelidoDoLogin('Léo Júnior!')).toBe('leojunior')
    expect(apelidoDoLogin('???')).toBe('filho')
    expect(apelidoDoLogin('Maria Eduarda Silva Santos')).toBe('mariaeduarda')
  })
  it('monta o e-mail interno com o sufixo em minúsculas', () => {
    expect(loginDoFilho('Léo', 'K3X9')).toBe('leo.k3x9@familia.lev.invalid')
    expect(ehLoginInterno('leo.k3x9@familia.lev.invalid')).toBe(true)
    expect(ehLoginInterno('ana@exemplo.com')).toBe(false)
  })
  it('o sufixo gerado tem 4 caracteres', () => expect(gerarSufixoDoLogin()).toHaveLength(4))
})

describe('senha provisória', () => {
  it('tem três grupos de 4 e passa do tamanho mínimo', () => {
    const s = senhaDosBytes(new Uint8Array(12))
    expect(s).toBe('AAAA-AAAA-AAAA')
    expect(s.length).toBeGreaterThanOrEqual(TAMANHO_MINIMO_SENHA)
    expect(gerarSenhaProvisoria()).toMatch(/^[A-HJ-NP-Z2-9]{4}(-[A-HJ-NP-Z2-9]{4}){2}$/)
    expect(gerarSenhaProvisoria()).not.toBe(gerarSenhaProvisoria())
  })
})

describe('aviso de trocar a senha', () => {
  it('só vale com true', () => {
    expect(precisaTrocarSenha({ trocar_senha: true })).toBe(true)
    expect(precisaTrocarSenha({ trocar_senha: 'true' })).toBe(false)
    expect(precisaTrocarSenha({})).toBe(false)
    expect(precisaTrocarSenha(null)).toBe(false)
  })
})
