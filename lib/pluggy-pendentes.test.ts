import { describe, expect, it } from 'vitest'
import { itensPendentes } from './pluggy-pendentes'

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
