import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { FerramentaCard } from './FerramentaCard'

const base = { id: 'banco', titulo: 'Contas', descricao: 'Veja suas contas.' } as const

describe('FerramentaCard', () => {
  it('mostra o nome e o aviso "Em breve" quando indisponível, sem link', () => {
    render(<ul><FerramentaCard ferramenta={{ ...base, disponivel: false }} /></ul>)
    expect(screen.getByText('Contas')).toBeTruthy()
    expect(screen.getByText('Em breve')).toBeTruthy()
    expect(screen.queryByRole('link')).toBeNull()
  })

  it('não mostra "Em breve" quando a ferramenta está disponível', () => {
    render(<ul><FerramentaCard ferramenta={{ ...base, disponivel: true }} /></ul>)
    expect(screen.queryByText('Em breve')).toBeNull()
  })

  it('vira link quando disponível e com destino', () => {
    render(<ul><FerramentaCard ferramenta={{ ...base, disponivel: true, href: '/contas' }} /></ul>)
    expect(screen.getByRole('link', { name: 'Contas' }).getAttribute('href')).toBe('/contas')
  })
})
