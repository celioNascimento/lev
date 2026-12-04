import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import PaginaTermos, { metadata } from './page'

describe('página /termos', () => {
  it('mostra os Termos de Uso com o link para a Política de Privacidade', () => {
    render(<PaginaTermos />)
    expect(screen.getByRole('heading', { level: 1, name: 'Termos de Uso' })).toBeTruthy()
    expect(screen.getByRole('region', { name: /Famílias e compartilhamento/ })).toBeTruthy()
    expect(screen.getByRole('link', { name: 'Ler a Política de Privacidade' }).getAttribute('href')).toBe('/privacidade')
  })

  it('tem o título da aba', () => {
    expect(metadata.title).toBe('Termos de Uso | Lev')
  })
})
