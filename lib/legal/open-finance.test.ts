import { describe, expect, it } from 'vitest'
import { semPausadas } from './open-finance'

describe('semPausadas', () => {
  it('tira da lista os Item IDs com a leitura pausada, inclusive os das variáveis da Vercel', () => {
    expect(semPausadas(['a', 'b', 'c'], ['b'])).toEqual(['a', 'c'])
  })
  it('sem pausadas, devolve tudo', () => {
    expect(semPausadas(['a', 'b'], [])).toEqual(['a', 'b'])
  })
  it('pausada que não está na lista não muda nada', () => {
    expect(semPausadas(['a'], ['z'])).toEqual(['a'])
  })
})
