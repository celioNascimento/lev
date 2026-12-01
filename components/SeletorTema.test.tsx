import { fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { SeletorTema } from './SeletorTema'

beforeEach(() => {
  localStorage.clear()
  document.documentElement.classList.remove('dark')
  window.matchMedia = ((q: string) => ({ matches: false, media: q, addEventListener() {}, removeEventListener() {} })) as unknown as typeof window.matchMedia
})
afterEach(() => document.documentElement.classList.remove('dark'))

describe('SeletorTema', () => {
  it('começa em Automático', () => {
    render(<SeletorTema />)
    expect(screen.getByRole('radio', { name: 'Automático' }).getAttribute('aria-checked')).toBe('true')
  })

  it('Escuro põe a classe dark no <html> e guarda a escolha; Claro tira', () => {
    render(<SeletorTema />)
    fireEvent.click(screen.getByRole('radio', { name: 'Escuro' }))
    expect(document.documentElement.classList.contains('dark')).toBe(true)
    expect(localStorage.getItem('lev-tema')).toBe('escuro')
    expect(screen.getByRole('radio', { name: 'Escuro' }).getAttribute('aria-checked')).toBe('true')
    fireEvent.click(screen.getByRole('radio', { name: 'Claro' }))
    expect(document.documentElement.classList.contains('dark')).toBe(false)
    expect(localStorage.getItem('lev-tema')).toBe('claro')
  })

  it('Automático segue o aparelho', () => {
    window.matchMedia = ((q: string) => ({ matches: true, media: q, addEventListener() {}, removeEventListener() {} })) as unknown as typeof window.matchMedia
    render(<SeletorTema />)
    fireEvent.click(screen.getByRole('radio', { name: 'Claro' }))
    fireEvent.click(screen.getByRole('radio', { name: 'Automático' }))
    expect(document.documentElement.classList.contains('dark')).toBe(true)
  })
})
