import { describe, expect, it } from 'vitest'
import { cadastroAberto, NOME_DA_CHAVE } from './chave'

describe('cadastroAberto', () => {
  it('fica fechado sem a chave, vazia ou com outro valor', () => {
    expect(cadastroAberto({})).toBe(false)
    expect(cadastroAberto({ [NOME_DA_CHAVE]: '' })).toBe(false)
    expect(cadastroAberto({ [NOME_DA_CHAVE]: 'true' })).toBe(false)
    expect(cadastroAberto({ [NOME_DA_CHAVE]: 'nao' })).toBe(false)
  })
  it('abre só com "sim"', () => {
    expect(cadastroAberto({ [NOME_DA_CHAVE]: 'sim' })).toBe(true)
    expect(cadastroAberto({ [NOME_DA_CHAVE]: ' SIM ' })).toBe(true)
  })
})
