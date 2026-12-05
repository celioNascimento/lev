import { render, screen, within } from '@testing-library/react'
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
  it('a aba Cartão fica marcada também dentro de um cartão', () => {
    estado.caminho = '/contas/cartao/abc'
    render(<BarraAbas />)
    expect(screen.getByRole('link', { name: /Cartão/ }).getAttribute('aria-current')).toBe('page')
    expect(screen.getByRole('link', { name: /Mês/ }).getAttribute('aria-current')).toBeNull()
  })
  it('tem cinco abas, incluindo Pagar e Saúde', () => {
    render(<BarraAbas />)
    expect(within(screen.getByRole('navigation')).getAllByRole('link')).toHaveLength(5)
    expect(screen.getByRole('link', { name: /Pagar/ }).getAttribute('href')).toBe('/contas/pagar')
    expect(screen.getByRole('link', { name: /Saúde/ }).getAttribute('href')).toBe('/contas/saude')
  })
  it('sem marcas, nenhuma aba ganha ponto', () => {
    render(<BarraAbas />)
    expect(screen.queryByRole('img', { name: 'Há algo para confirmar' })).toBeNull()
  })
  it('põe o ponto só na aba marcada, sem mudar o nome do link', () => {
    render(<BarraAbas marcas={['/contas/cartao']} />)
    const pontos = screen.getAllByRole('img', { name: 'Há algo para confirmar' })
    expect(pontos).toHaveLength(1)
    expect(screen.getByRole('link', { name: /Cartão/ }).contains(pontos[0])).toBe(true)
    expect(screen.getByRole('link', { name: /Mês/ }).querySelector('[role="img"][aria-label="Há algo para confirmar"]')).toBeNull()
  })
  it('o ponto também pode ficar na aba Pagar', () => {
    render(<BarraAbas marcas={['/contas/pagar']} />)
    const pontos = screen.getAllByRole('img', { name: 'Há algo para confirmar' })
    expect(pontos).toHaveLength(1)
    expect(screen.getByRole('link', { name: /Pagar/ }).contains(pontos[0])).toBe(true)
  })
  it('o ponto também pode ficar na aba Saúde', () => {
    render(<BarraAbas marcas={['/contas/saude']} />)
    const pontos = screen.getAllByRole('img', { name: 'Há algo para confirmar' })
    expect(pontos).toHaveLength(1)
    expect(screen.getByRole('link', { name: /Saúde/ }).contains(pontos[0])).toBe(true)
  })
  it('leva o mês escolhido para Mês, mas não para Cartão (que abre a lista de cartões) nem Investimentos', () => {
    estado.consulta = 'mes=2026-10'
    render(<BarraAbas />)
    expect(screen.getByRole('link', { name: /Mês/ }).getAttribute('href')).toBe('/contas?mes=2026-10')
    expect(screen.getByRole('link', { name: /Cartão/ }).getAttribute('href')).toBe('/contas/cartao')
    expect(screen.getByRole('link', { name: /Investimentos/ }).getAttribute('href')).toBe('/contas/investimentos')
  })

  it('o botão + de lançar aparece nas cinco abas e não nas telas de dentro', () => {
    for (const caminho of ['/contas', '/contas/pagar', '/contas/cartao', '/contas/investimentos', '/contas/saude']) {
      estado.caminho = caminho
      const { unmount } = render(<BarraAbas />)
      expect(screen.getByRole('link', { name: /Lançar gasto ou entrada à mão/ }).getAttribute('href')).toBe('/contas/lancamento')
      unmount()
    }
    for (const caminho of ['/contas/lancamento', '/contas/cartao/abc', '/contas/orcamentos']) {
      estado.caminho = caminho
      const { unmount } = render(<BarraAbas />)
      expect(screen.queryByRole('link', { name: /Lançar gasto ou entrada à mão/ })).toBeNull()
      unmount()
    }
  })
})
