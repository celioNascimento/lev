import { render, screen } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'

const estado = { caminho: '/contas', consulta: '' }
vi.mock('next/navigation', () => ({
  usePathname: () => estado.caminho,
  useSearchParams: () => new URLSearchParams(estado.consulta),
}))

import { BarraAbas } from './BarraAbas'

describe('BarraAbas', () => {
  beforeEach(() => { estado.caminho = '/contas'; estado.consulta = '' })

  it('marca a aba atual', () => {
    estado.caminho = '/contas/cartao'
    render(<BarraAbas />)
    expect(screen.getByRole('link', { name: /Cartão/ }).getAttribute('aria-current')).toBe('page')
    expect(screen.getByRole('link', { name: /Mês/ }).getAttribute('aria-current')).toBeNull()
  })
  it('tem quatro abas, incluindo Saúde', () => {
    render(<BarraAbas />)
    expect(screen.getAllByRole('link')).toHaveLength(4)
    expect(screen.getByRole('link', { name: /Saúde/ }).getAttribute('href')).toBe('/contas/saude')
  })
  it('leva o mês escolhido para Mês e Cartão, mas não para Investimentos', () => {
    estado.consulta = 'mes=2026-10'
    render(<BarraAbas />)
    expect(screen.getByRole('link', { name: /Mês/ }).getAttribute('href')).toBe('/contas?mes=2026-10')
    expect(screen.getByRole('link', { name: /Cartão/ }).getAttribute('href')).toBe('/contas/cartao?mes=2026-10')
    expect(screen.getByRole('link', { name: /Investimentos/ }).getAttribute('href')).toBe('/contas/investimentos')
  })
})
