import { describe, expect, it } from 'vitest'
import { extrairBearer, lerOpcoes, nivelDoToken } from './requisicao'

const jwt = (claims: object) => `cabecalho.${Buffer.from(JSON.stringify(claims)).toString('base64url')}.assinatura`

describe('extrairBearer', () => {
  it('pega o token do cabeçalho', () => {
    expect(extrairBearer('Bearer abc.def.ghi')).toBe('abc.def.ghi')
    expect(extrairBearer('bearer  xyz')).toBe('xyz')
  })
  it('recusa tudo o que não for "Bearer <token>"', () => {
    for (const v of [null, '', 'Bearer', 'Bearer ', 'Basic abc', 'abc', 'Bearer a b']) expect(extrairBearer(v)).toBeNull()
  })
})

describe('nivelDoToken', () => {
  it('lê aal1 e aal2', () => {
    expect(nivelDoToken(jwt({ aal: 'aal2' }))).toBe('aal2')
    expect(nivelDoToken(jwt({ aal: 'aal1' }))).toBe('aal1')
  })
  it('token estranho ou sem aal vira nulo', () => {
    expect(nivelDoToken('lixo')).toBeNull()
    expect(nivelDoToken('a.%%%.c')).toBeNull()
    expect(nivelDoToken(jwt({}))).toBeNull()
    expect(nivelDoToken(jwt({ aal: 'aal9' }))).toBeNull()
  })
})

describe('lerOpcoes', () => {
  it('sem parâmetros: família e valores à mostra', () => {
    expect(lerOpcoes(new URLSearchParams())).toEqual({ espaco: 'familia', esconderValores: false, blocos: null })
  })
  it('lê o espaço e esconde valores com valores=0', () => {
    expect(lerOpcoes(new URLSearchParams('espaco=meu&valores=0'))).toEqual({ espaco: 'meu', esconderValores: true, blocos: null })
    expect(lerOpcoes(new URLSearchParams('espaco=tudo&valores=1'))).toEqual({ espaco: 'tudo', esconderValores: false, blocos: null })
  })
  it('valor estranho cai no padrão', () => {
    expect(lerOpcoes(new URLSearchParams('espaco=casa-da-vizinha&valores=talvez'))).toEqual({ espaco: 'familia', esconderValores: false, blocos: null })
  })
  it('lê a lista de blocos, limpando espaços e vazios', () => {
    expect(lerOpcoes(new URLSearchParams('blocos=saldo, fatura,,')).blocos).toEqual(['saldo', 'fatura'])
    expect(lerOpcoes(new URLSearchParams('blocos=')).blocos).toEqual([])
  })
  it('limita o tamanho da lista de blocos', () => {
    const muitos = Array.from({ length: 50 }, (_, n) => `b${n}`).join(',')
    expect(lerOpcoes(new URLSearchParams(`blocos=${muitos}`)).blocos).toHaveLength(20)
  })
})
