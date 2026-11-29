import { describe, expect, it } from 'vitest'
import { CONECTOR_MEU_PLUGGY, ehMeuPluggy, itemIdValido, itensPendentes, mensagemErroWidget } from './pluggy-connect'

describe('ehMeuPluggy', () => {
  it('aceita pelo id do conector ou pelo nome, com variações de caixa e espaço', () => {
    expect(ehMeuPluggy({ connector: { id: CONECTOR_MEU_PLUGGY } })).toBe(true)
    expect(ehMeuPluggy({ connector: { name: 'MeuPluggy' } })).toBe(true)
    expect(ehMeuPluggy({ connector: { name: 'meu pluggy' } })).toBe(true)
  })
  it('recusa outros bancos e item sem conector', () => {
    expect(ehMeuPluggy({ connector: { id: 201, name: 'Nubank' } })).toBe(false)
    expect(ehMeuPluggy({ connector: null })).toBe(false)
    expect(ehMeuPluggy({})).toBe(false)
  })
})

describe('itemIdValido', () => {
  it('só aceita uuid', () => {
    expect(itemIdValido('e062ab2b-9006-45e8-b689-defabba53647')).toBe(true)
    for (const v of ['', 'abc', 123, null, undefined, '../../x', 'e062ab2b-9006-45e8-b689-defabba5364']) expect(itemIdValido(v)).toBe(false)
  })
})

describe('mensagemErroWidget', () => {
  it('explica o endereço não liberado e o resto em português simples', () => {
    expect(mensagemErroWidget('CONNECT_EMBED_ORIGIN_NOT_ALLOWED')).toMatch(/painel do Pluggy/)
    expect(mensagemErroWidget('CONNECT_CONFIG_UNAVAILABLE')).toMatch(/indisponível/)
    expect(mensagemErroWidget(undefined)).toMatch(/Tente de novo/)
  })
})

describe('itensPendentes', () => {
  it('só as conexões nunca lidas e as da Vercel que ainda não viraram conexão', () => {
    const conexoes = [{ itemId: 'a', lida: true }, { itemId: 'b', lida: false }]
    expect(itensPendentes(['a', 'c'], conexoes)).toEqual(['c', 'b'])
  })
  it('nada pendente quando tudo já foi lido', () => {
    expect(itensPendentes(['a'], [{ itemId: 'a', lida: true }])).toEqual([])
    expect(itensPendentes([], [])).toEqual([])
  })
  it('não repete um id que está na Vercel e guardado sem leitura', () => {
    expect(itensPendentes(['b'], [{ itemId: 'b', lida: false }])).toEqual(['b'])
  })
})
