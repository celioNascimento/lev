import { describe, expect, it } from 'vitest'
import { GRUPOS } from './categorias'
import { CORES_CATEGORIA, corDoGrupo, iconeDoGrupo } from './icone-categoria'

describe('ícone e cor da categoria', () => {
  it('toda categoria do Levia tem um ícone próprio (só as sem mapa caem em "outros")', () => {
    for (const g of GRUPOS) {
      const icone = iconeDoGrupo(g)
      if (g === 'Outros') expect(icone).toBe('outros')
      else expect(icone).not.toBe('outros')
    }
  })

  it('categoria criada pela pessoa usa o ícone "outros"', () => {
    expect(iconeDoGrupo('Pets')).toBe('outros')
  })

  it('as categorias do Levia (fora "Outros") têm cores diferentes entre si', () => {
    const cores = GRUPOS.filter((g) => g !== 'Outros').map(corDoGrupo)
    expect(new Set(cores).size).toBe(cores.length)
  })

  it('a cor é sempre a mesma para o mesmo nome e vem da lista', () => {
    expect(corDoGrupo('Mercado')).toBe(corDoGrupo('Mercado'))
    for (const g of [...GRUPOS, 'Pets']) expect(CORES_CATEGORIA).toContain(corDoGrupo(g))
  })
})
