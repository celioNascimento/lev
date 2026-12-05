import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { MeusDados } from './MeusDados'

describe('MeusDados', () => {
  it('mostra o resumo por assunto, o botão de baixar e os avisos', () => {
    render(<MeusDados resumo={[{ grupo: 'dinheiro', rotulo: 'Dinheiro', total: 12 }]} avisos={['O cofre sai cifrado.']} />)
    expect(screen.getByText('Dinheiro')).toBeTruthy()
    expect(screen.getByText('12')).toBeTruthy()
    const link = screen.getByRole('link', { name: /Baixar meus dados/ })
    expect(link.getAttribute('href')).toBe('/api/meus-dados')
    expect(link.hasAttribute('download')).toBe(true)
    expect(screen.getByText('O cofre sai cifrado.')).toBeTruthy()
  })
  it('sem registros, diz isso', () => {
    render(<MeusDados resumo={[]} avisos={[]} />)
    expect(screen.getByText('Ainda não há registros.')).toBeTruthy()
  })
})
