import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { BotaoLancar } from './BotaoLancar'

describe('BotaoLancar', () => {
  it('é um link com nome acessível que leva a lançar à mão', () => {
    render(<BotaoLancar />)
    const botao = screen.getByRole('link', { name: 'Lançar gasto ou entrada à mão' })
    expect(botao.getAttribute('href')).toBe('/contas/lancamento')
  })

  it('fica fixo no canto de baixo à direita, acima da barra de abas', () => {
    render(<BotaoLancar />)
    const classes = screen.getByRole('link', { name: 'Lançar gasto ou entrada à mão' }).className
    expect(classes).toContain('fixed')
    expect(classes).toContain('right-5')
    expect(classes).toContain('bottom-[calc(5.5rem+env(safe-area-inset-bottom))]')
  })
})
