import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { VeiculosSoAdultos } from './VeiculosSoAdultos'

describe('VeiculosSoAdultos', () => {
  it('explica que é só para adultos e leva ao início', () => {
    render(<VeiculosSoAdultos />)
    expect(screen.getByText('Esta tela é só para os adultos da família.')).toBeTruthy()
    expect(screen.getByRole('link', { name: 'Voltar ao início' }).getAttribute('href')).toBe('/')
  })
})
