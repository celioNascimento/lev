import { render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import PaginaComoExcluirConta, { metadata } from './page'

describe('página /como-excluir-conta', () => {
  afterEach(() => vi.unstubAllEnvs())

  it('mostra as instruções, com o pedido por e-mail e o link para a Política', () => {
    render(<PaginaComoExcluirConta />)
    expect(screen.getByRole('heading', { level: 1, name: 'Como excluir a sua conta e os seus dados' })).toBeTruthy()
    expect(screen.getByRole('region', { name: /Pelo aplicativo/ })).toBeTruthy()
    expect(screen.getByRole('region', { name: /Se você não consegue entrar/ })).toBeTruthy()
    expect(screen.getByRole('link', { name: 'Ler a Política de Privacidade' }).getAttribute('href')).toBe('/privacidade')
  })

  it('com a conexão bancária desligada, não fala de bancos conectados nem de Pluggy', () => {
    vi.stubEnv('NEXT_PUBLIC_CONEXAO_BANCARIA', 'desligada')
    const { container } = render(<PaginaComoExcluirConta />)
    expect(container.textContent).not.toMatch(/Pluggy|Open Finance|bancos que você conectou/)
  })

  it('tem o título da aba', () => {
    expect(metadata.title).toBe('Como excluir a sua conta')
  })
})
