import { render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { CabecalhoHome } from './CabecalhoHome'

vi.mock('@/services/autenticacao', () => ({ sair: vi.fn() }))

describe('CabecalhoHome', () => {
  it('tem o título "Início" e o ☰ do menu dos módulos', () => {
    render(<CabecalhoHome />)
    expect(screen.getByRole('heading', { name: 'Início' })).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Menu' })).toBeTruthy()
  })

  it('usa o cabeçalho com o filete em degradê (classe compartilhada com as telas dos módulos)', () => {
    render(<CabecalhoHome />)
    expect(screen.getByRole('banner').className).toContain('cabecalho-lev')
  })
})
