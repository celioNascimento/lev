import { render } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { Logo } from '@/components/Logo'

describe('Logo', () => {
  it('usa a imagem completa por padrão, na proporção real', () => {
    const { container } = render(<Logo largura={520} />)
    const img = container.querySelector('img')!
    expect(img.getAttribute('src')).toContain('logo.png')
    expect(img.getAttribute('height')).toBe('411')
    expect(img.getAttribute('aria-hidden')).toBe('true')
  })

  it('usa só o nome na variante "nome", na proporção real', () => {
    const { container } = render(<Logo variante="nome" largura={900} />)
    const img = container.querySelector('img')!
    expect(img.getAttribute('src')).toContain('logo-nome.png')
    expect(img.getAttribute('height')).toBe('263')
  })

  it('usa o nome em branco na variante "nome-branco"', () => {
    const { container } = render(<Logo variante="nome-branco" largura={900} />)
    const img = container.querySelector('img')!
    expect(img.getAttribute('src')).toContain('logo-nome-branco.png')
    expect(img.getAttribute('height')).toBe('263')
  })
})
