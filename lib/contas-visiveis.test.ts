import { describe, expect, it } from 'vitest'
import { alternarOculta, lerOcultas, serializarOcultas, visiveis } from './contas-visiveis'

describe('contas que aparecem', () => {
  it('lê só uma lista de textos; o resto vira "nenhuma escondida"', () => {
    expect(lerOcultas('["a","b"]')).toEqual(['a', 'b'])
    expect(lerOcultas('["a","a",""]')).toEqual(['a'])
    expect(lerOcultas('[1,"a",null]')).toEqual(['a'])
    expect(lerOcultas('{"a":1}')).toEqual([])
    expect(lerOcultas('não é json')).toEqual([])
    expect(lerOcultas(null)).toEqual([])
    expect(lerOcultas(undefined)).toEqual([])
  })

  it('serializa sem repetir e volta igual', () => {
    expect(lerOcultas(serializarOcultas(['a', 'b', 'a']))).toEqual(['a', 'b'])
  })

  it('alterna: esconde a visível e mostra a escondida', () => {
    expect(alternarOculta([], 'a')).toEqual(['a'])
    expect(alternarOculta(['a', 'b'], 'a')).toEqual(['b'])
  })

  it('tira só as escondidas da lista, mantendo a ordem; conta nova aparece sozinha', () => {
    const contas = [{ id: 'a' }, { id: 'b' }, { id: 'c' }]
    expect(visiveis(contas, ['b'])).toEqual([{ id: 'a' }, { id: 'c' }])
    expect(visiveis(contas, [])).toEqual(contas)
    expect(visiveis(contas, ['b', 'apagada'])).toEqual([{ id: 'a' }, { id: 'c' }])
  })
})
