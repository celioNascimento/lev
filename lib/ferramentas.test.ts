import { describe, expect, it } from 'vitest'
import { FERRAMENTAS, ferramentasDoPapel } from './ferramentas'

describe('FERRAMENTAS', () => {
  it('tem as ferramentas planejadas, sem ids repetidos', () => {
    const ids = FERRAMENTAS.map((f) => f.id)
    expect(ids).toEqual(['banco', 'planejamento', 'cofre', 'quadro', 'veiculo'])
    expect(new Set(ids).size).toBe(ids.length)
  })

  it('Projetos e planejamento está disponível e leva para /projetos', () => {
    const f = FERRAMENTAS.find((x) => x.id === 'planejamento')
    expect(f).toMatchObject({ disponivel: true, href: '/projetos' })
  })

  it('Veículos está disponível e leva para /veiculos', () => {
    const f = FERRAMENTAS.find((x) => x.id === 'veiculo')
    expect(f).toMatchObject({ disponivel: true, href: '/veiculos' })
  })

  it('todas têm título e descrição preenchidos', () => {
    for (const f of FERRAMENTAS) {
      expect(f.titulo.trim()).not.toBe('')
      expect(f.descricao.trim()).not.toBe('')
    }
  })
})

describe('ferramentasDoPapel', () => {
  it('filho e tablet não veem Veículos; adulto e papel desconhecido veem tudo', () => {
    expect(ferramentasDoPapel('filho').map((f) => f.id)).not.toContain('veiculo')
    expect(ferramentasDoPapel('quadro').map((f) => f.id)).not.toContain('veiculo')
    expect(ferramentasDoPapel('adulto')).toEqual(FERRAMENTAS)
    expect(ferramentasDoPapel(null)).toEqual(FERRAMENTAS)
  })
})
