import { render } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { corDaPosicao, RoscaProporcoes } from './RoscaProporcoes'
import { fatiasDaRosca } from '@/lib/financas/investimentos-telas'

describe('RoscaProporcoes', () => {
  it('desenha uma fatia por parte, com a cor do tema na ordem e título com a %', () => {
    const fatias = fatiasDaRosca([{ rotulo: 'A', total: 60 }, { rotulo: 'B', total: 40 }])
    const { container } = render(<RoscaProporcoes fatias={fatias} descricao="teste" />)
    const aneis = container.querySelectorAll('circle[stroke-dasharray]')
    expect(aneis).toHaveLength(2)
    expect((aneis[0] as SVGElement).style.stroke).toBe('var(--tema-serie-1)')
    expect((aneis[1] as SVGElement).style.stroke).toBe('var(--tema-serie-2)')
    expect(container.textContent).toContain('A: 60%')
  })

  it('uma fatia só preenche o anel inteiro, sem respiro', () => {
    const { container } = render(<RoscaProporcoes fatias={fatiasDaRosca([{ rotulo: 'A', total: 10 }])} descricao="teste" />)
    const anel = container.querySelector('circle[stroke-dasharray]') as SVGElement
    const [visivel, resto] = anel.getAttribute('stroke-dasharray')!.split(' ').map(Number)
    expect(visivel + resto).toBeCloseTo(2 * Math.PI * 38, 3)
    expect(resto).toBeCloseTo(0, 3)
  })

  it('"Outros" usa o cinza e tem acessibilidade pela descrição', () => {
    const muitas = fatiasDaRosca(Array.from({ length: 7 }, (_, i) => ({ rotulo: `P${i}`, total: 10 + i })))
    const { container, getByRole } = render(<RoscaProporcoes fatias={muitas} descricao="sete partes" />)
    const aneis = container.querySelectorAll('circle[stroke-dasharray]')
    expect((aneis[5] as SVGElement).style.stroke).toBe('var(--tema-serie-outros)')
    expect(getByRole('img', { name: 'sete partes' })).toBeTruthy()
  })
})

describe('corDaPosicao', () => {
  it('é igual à da rosca: própria até 6 partes, cinza da 6ª em diante quando há mais', () => {
    expect(corDaPosicao(0, 3)).toBe('var(--tema-serie-1)')
    expect(corDaPosicao(5, 6)).toBe('var(--tema-serie-6)')
    expect(corDaPosicao(4, 8)).toBe('var(--tema-serie-5)')
    expect(corDaPosicao(5, 8)).toBe('var(--tema-serie-outros)')
    expect(corDaPosicao(7, 8)).toBe('var(--tema-serie-outros)')
  })
})
