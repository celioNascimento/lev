import { render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import PaginaPrivacidade, { metadata } from './page'

describe('página /privacidade', () => {
  afterEach(() => vi.unstubAllEnvs())

  it('mostra a Política de Privacidade com o link para os Termos', () => {
    render(<PaginaPrivacidade />)
    expect(screen.getByRole('heading', { level: 1, name: 'Política de Privacidade' })).toBeTruthy()
    expect(screen.getByRole('region', { name: /Open Finance e o Pluggy/ })).toBeTruthy()
    expect(screen.getByRole('link', { name: 'Ler os Termos de Uso' }).getAttribute('href')).toBe('/termos')
  })

  it('com a conexão bancária desligada, fala de importação e não do Pluggy', () => {
    vi.stubEnv('NEXT_PUBLIC_CONEXAO_BANCARIA', 'desligada')
    render(<PaginaPrivacidade />)
    expect(screen.getByRole('region', { name: /Importação de extratos/ })).toBeTruthy()
    expect(screen.queryByRole('region', { name: /Open Finance e o Pluggy/ })).toBeNull()
  })

  it('tem o título da aba', () => {
    expect(metadata.title).toBe('Política de Privacidade')
  })
})
