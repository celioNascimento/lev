import { render, screen, within } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { PainelTags } from './PainelTags'

vi.mock('next/navigation', () => ({ useRouter: () => ({ refresh: vi.fn(), push: vi.fn() }) }))
vi.mock('@/app/contas/acoes', () => ({ criarTagAcao: vi.fn() }))

const tag = { id: 't1', nome: 'Viagem Gramado', foraDaMedia: true, inicio: null, fim: null }

describe('PainelTags', () => {
  it('lista as tags no modelo de lista, com total à direita, e leva à tela de cada uma', () => {
    render(<PainelTags itens={[{ tag, total: 1500, quantidade: 3 }]} />)
    const linha = within(screen.getByRole('region', { name: 'Suas tags' })).getByRole('link', { name: /^Viagem Gramado/ })
    expect(linha.getAttribute('href')).toBe('/contas/tags/t1')
    expect(linha.textContent).toContain('3 compras · fora da média')
    expect(linha.textContent).toMatch(/1\.500,00/)
  })

  it('sem tags, explica como começar e mantém o formulário', () => {
    render(<PainelTags itens={[]} />)
    expect(screen.getByText(/Nenhuma ainda/)).toBeTruthy()
    expect(screen.getByRole('region', { name: 'Nova tag' })).toBeTruthy()
  })
})
