import { render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import PaginaTermos, { metadata } from './page'

describe('página /termos', () => {
  afterEach(() => vi.unstubAllEnvs())

  it('mostra os Termos de Uso com o link para a Política de Privacidade', () => {
    render(<PaginaTermos />)
    expect(screen.getByRole('heading', { level: 1, name: 'Termos de Uso' })).toBeTruthy()
    expect(screen.getByRole('region', { name: /Famílias e compartilhamento/ })).toBeTruthy()
    expect(screen.getByRole('link', { name: 'Ler a Política de Privacidade' }).getAttribute('href')).toBe('/privacidade')
  })

  it('com a conexão bancária desligada, fala de importação e não de Open Finance', () => {
    vi.stubEnv('NEXT_PUBLIC_CONEXAO_BANCARIA', 'desligada')
    render(<PaginaTermos />)
    expect(screen.getByRole('region', { name: /Importação de extratos/ })).toBeTruthy()
    expect(screen.queryByRole('region', { name: /Conexão com bancos/ })).toBeNull()
  })

  it('tem o título da aba', () => {
    expect(metadata.title).toBe('Termos de Uso')
  })
})
