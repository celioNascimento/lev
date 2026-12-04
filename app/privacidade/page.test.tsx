import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import PaginaPrivacidade, { metadata } from './page'

describe('página /privacidade', () => {
  it('mostra a Política de Privacidade com o link para os Termos', () => {
    render(<PaginaPrivacidade />)
    expect(screen.getByRole('heading', { level: 1, name: 'Política de Privacidade' })).toBeTruthy()
    expect(screen.getByRole('region', { name: /Open Finance e o Pluggy/ })).toBeTruthy()
    expect(screen.getByRole('link', { name: 'Ler os Termos de Uso' }).getAttribute('href')).toBe('/termos')
  })

  it('tem o título da aba', () => {
    expect(metadata.title).toBe('Política de Privacidade | Lev')
  })
})
