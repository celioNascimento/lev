import { fireEvent, render, screen, within } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { PainelProjetos } from './PainelProjetos'

const push = vi.fn()
vi.mock('next/navigation', () => ({ useRouter: () => ({ refresh: vi.fn(), push }) }))
vi.mock('@/app/projetos/acoes', () => ({ criarProjetoAcao: vi.fn(async () => ({ ok: true, id: 'novo' })) }))

const projeto = { id: 'p1', nome: 'Reforma do banheiro', tipo: 'obra', status: 'andando', observacao: null } as const

describe('PainelProjetos', () => {
  it('o ⋮ tem "Novo projeto", que reabre a lista com o formulário aberto (?novo=1)', () => {
    render(<PainelProjetos projetos={[{ projeto, previsto: 0, itens: 0 }]} />)
    fireEvent.click(screen.getByRole('button', { name: 'Mais ações' }))
    expect(within(screen.getByRole('dialog', { name: 'Mais ações' })).getByRole('link', { name: 'Novo projeto' }).getAttribute('href')).toBe('/projetos?novo=1')
  })

  it('com abrirNovo, o formulário já vem aberto mesmo com projetos', () => {
    render(<PainelProjetos projetos={[{ projeto, previsto: 0, itens: 0 }]} abrirNovo />)
    expect(screen.getByRole('button', { name: 'Criar projeto' })).toBeTruthy()
  })

  it('sem projetos, explica e já mostra o formulário aberto', () => {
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
    expect(screen.getByRole('link', { name: /Reforma do banheiro/ }).textContent).toMatch(/· 1 item(?!s)/)
  })

  it('com projetos, o formulário começa fechado e abre pelo botão "+ Novo projeto"', () => {
    render(<PainelProjetos projetos={[{ projeto, previsto: 0, itens: 0 }]} />)
    expect(screen.queryByRole('button', { name: 'Criar projeto' })).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: '+ Novo projeto' }))
    expect(screen.getByRole('button', { name: 'Criar projeto' })).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: 'Cancelar' }))
    expect(screen.queryByRole('button', { name: 'Criar projeto' })).toBeNull()
  })

  it('ao criar, abre direto a tela do projeto novo', async () => {
    render(<PainelProjetos projetos={[{ projeto, previsto: 0, itens: 0 }]} />)
    fireEvent.click(screen.getByRole('button', { name: '+ Novo projeto' }))
    fireEvent.change(screen.getByLabelText('Nome do projeto'), { target: { value: 'Viagem' } })
    fireEvent.click(screen.getByRole('button', { name: 'Criar projeto' }))
    await vi.waitFor(() => expect(push).toHaveBeenCalledWith('/projetos/novo'))
  })

  it('concluídos e cancelados ficam numa seção recolhida; os ativos aparecem na lista', () => {
    const outro = { ...projeto, id: 'p2', nome: 'Pintura antiga', status: 'concluido' } as const
    render(<PainelProjetos projetos={[{ projeto, previsto: 0, itens: 0 }, { projeto: outro, previsto: 0, itens: 0 }]} />)
    expect(within(screen.getByRole('region', { name: 'Seus projetos' })).getByText('Reforma do banheiro')).toBeTruthy()
    expect(within(screen.getByRole('region', { name: 'Seus projetos' })).queryByText('Pintura antiga')).toBeNull()
    const botao = screen.getByRole('button', { name: /Mostrar/ })
    expect(screen.getByRole('region', { name: 'Concluídos e cancelados' })).toBeTruthy()
    expect(screen.getByText('Concluídos e cancelados (1)')).toBeTruthy()
    expect(screen.getByText('Pintura antiga').closest('[hidden]')).not.toBeNull()
    fireEvent.click(botao)
    expect(screen.getByText('Pintura antiga').closest('[hidden]')).toBeNull()
  })

  it('sem nenhum projeto encerrado, a seção recolhida não aparece', () => {
    render(<PainelProjetos projetos={[{ projeto, previsto: 0, itens: 0 }]} />)
    expect(screen.queryByRole('region', { name: 'Concluídos e cancelados' })).toBeNull()
  })
})
