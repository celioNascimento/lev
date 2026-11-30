import { render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'

const status = vi.hoisted(() => ({ pending: false }))
vi.mock('next/link', async () => {
  const real = await vi.importActual<typeof import('next/link')>('next/link')
  return { ...real, useLinkStatus: () => status }
})
import { SetaDesligada, SetaDoMes } from './SetaDoMes'

describe('SetaDoMes', () => {
  it('parada: mostra a seta e leva ao mês pedido', () => {
    status.pending = false
    render(<SetaDoMes href="/contas?mes=2026-12" rotulo="Próximo mês" sentido="proximo" />)
    const link = screen.getByRole('link', { name: 'Próximo mês' })
    expect(link.getAttribute('href')).toBe('/contas?mes=2026-12')
    expect(link.textContent).toBe('')
    expect(link.querySelector('svg')).not.toBeNull()
  })

  it('enquanto carrega: troca a seta por reticências e avisa quem usa leitor de tela', () => {
    status.pending = true
    render(<SetaDoMes href="/contas?mes=2026-12" rotulo="Próximo mês" sentido="proximo" />)
    expect(screen.getByRole('link', { name: 'Próximo mês' }).textContent).toContain('…')
    expect(screen.getByText('Carregando o mês')).toBeTruthy()
  })
})

describe('SetaDesligada', () => {
  it('guarda o espaço da seta, sem ser um link', () => {
    const { container } = render(<SetaDesligada sentido="proximo" />)
    expect(screen.queryByRole('link')).toBeNull()
    expect(container.querySelector('svg')).not.toBeNull()
  })
})
