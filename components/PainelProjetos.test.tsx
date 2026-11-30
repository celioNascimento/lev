import { render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { PainelProjetos } from './PainelProjetos'

vi.mock('next/navigation', () => ({ useRouter: () => ({ refresh: vi.fn(), push: vi.fn() }) }))
vi.mock('@/app/projetos/acoes', () => ({ criarProjetoAcao: vi.fn() }))

const projeto = { id: 'p1', nome: 'Reforma do banheiro', tipo: 'obra', status: 'andando', observacao: null } as const

describe('PainelProjetos', () => {
  it('sem projetos, explica e mostra o formulário', () => {
    render(<PainelProjetos projetos={[]} />)
    expect(screen.getByText(/ainda não tem projetos/i)).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Criar projeto' })).toBeTruthy()
  })

  it('lista o projeto com tipo, situação, previsto e número de itens, e leva para a tela dele', () => {
    render(<PainelProjetos projetos={[{ projeto, previsto: 4000.5, itens: 2 }]} />)
    const link = screen.getByRole('link', { name: /Reforma do banheiro/ })
    expect(link.getAttribute('href')).toBe('/projetos/p1')
    expect(link.textContent).toContain('Obra ou reforma · Em andamento')
    expect(link.textContent).toContain('2 itens')
    expect(link.textContent).toMatch(/4\.000,50/)
  })

  it('usa o singular para um item só', () => {
    render(<PainelProjetos projetos={[{ projeto, previsto: 0, itens: 1 }]} />)
    expect(screen.getByText('1 item')).toBeTruthy()
  })
})
