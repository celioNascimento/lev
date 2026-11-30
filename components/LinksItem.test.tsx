import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { LinksItem } from './LinksItem'

vi.mock('next/navigation', () => ({ useRouter: () => ({ refresh: vi.fn(), push: vi.fn() }) }))
vi.mock('@/app/projetos/acoes', () => ({ adicionarLinksItemAcao: vi.fn(), apagarLinkItemAcao: vi.fn() }))

const acoes = () => ({
  adicionar: vi.fn(async () => ({ ok: true as const })),
  apagar: vi.fn(async () => ({ ok: true as const })),
})
const salvos = [
  { id: 'l1', itemId: 'i1', titulo: 'Piso A', url: 'https://loja.com/a', preco: 1299.9 },
  { id: 'l2', itemId: 'i1', titulo: 'Piso B', url: 'javascript:alert(1)', preco: null },
]

describe('LinksItem', () => {
  it('começa com uma linha pronta e abre outra no "+ Adicionar link"', () => {
    render(<LinksItem itemId="i1" nomeItem="Piso" links={[]} acoes={acoes()} />)
    expect(screen.getAllByLabelText(/^Título do link/)).toHaveLength(1)
    expect(screen.queryByRole('button', { name: /Tirar a linha/ })).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: '+ Adicionar link' }))
    expect(screen.getAllByLabelText(/^Título do link/)).toHaveLength(2)
    expect(screen.getAllByRole('button', { name: /Tirar a linha/ })).toHaveLength(2)
  })

  it('tirar uma linha deixa as outras; a última linha só é esvaziada, nunca some', () => {
    render(<LinksItem itemId="i1" nomeItem="Piso" links={[]} acoes={acoes()} />)
    fireEvent.click(screen.getByRole('button', { name: '+ Adicionar link' }))
    fireEvent.change(screen.getByLabelText('Título do link 2'), { target: { value: 'Segunda' } })
    fireEvent.click(screen.getByRole('button', { name: 'Tirar a linha do link 1' }))
    expect((screen.getByLabelText('Título do link 1') as HTMLInputElement).value).toBe('Segunda')
    expect(screen.queryByLabelText('Título do link 2')).toBeNull()
  })

  it('envia só as linhas preenchidas e limpa o formulário depois de salvar', async () => {
    const a = acoes()
    render(<LinksItem itemId="i1" nomeItem="Piso" links={[]} acoes={a} />)
    fireEvent.click(screen.getByRole('button', { name: '+ Adicionar link' }))
    fireEvent.click(screen.getByRole('button', { name: '+ Adicionar link' }))
    fireEvent.change(screen.getByLabelText('Título do link 1'), { target: { value: 'Piso A' } })
    fireEvent.change(screen.getByLabelText('Endereço do link 1'), { target: { value: 'loja.com/a' } })
    fireEvent.change(screen.getByLabelText('Preço do link 1'), { target: { value: '89,90' } })
    fireEvent.change(screen.getByLabelText('Título do link 3'), { target: { value: 'Piso C' } })
    fireEvent.change(screen.getByLabelText('Endereço do link 3'), { target: { value: 'https://loja.com/c' } })
    fireEvent.click(screen.getByRole('button', { name: 'Salvar links' }))
    await waitFor(() => expect(a.adicionar).toHaveBeenCalledWith({
      itemId: 'i1',
      links: [{ titulo: 'Piso A', url: 'loja.com/a', preco: '89,90' }, { titulo: 'Piso C', url: 'https://loja.com/c', preco: '' }],
    }))
    await waitFor(() => expect(screen.getAllByLabelText(/^Título do link/)).toHaveLength(1))
    expect((screen.getByLabelText('Título do link 1') as HTMLInputElement).value).toBe('')
  })

  it('mostra o erro do servidor e mantém o que foi digitado', async () => {
    const a = { ...acoes(), adicionar: vi.fn(async () => ({ ok: false as const, erro: 'Escreva um título para o link.' })) }
    render(<LinksItem itemId="i1" nomeItem="Piso" links={[]} acoes={a} />)
    fireEvent.change(screen.getByLabelText('Endereço do link 1'), { target: { value: 'loja.com/a' } })
    fireEvent.click(screen.getByRole('button', { name: 'Salvar links' }))
    expect((await screen.findByRole('alert')).textContent).toBe('Escreva um título para o link.')
    expect((screen.getByLabelText('Endereço do link 1') as HTMLInputElement).value).toBe('loja.com/a')
  })

  it('lista os links salvos: link clicável seguro, preço quando há, e texto simples para endereço estranho', () => {
    render(<LinksItem itemId="i1" nomeItem="Piso" links={salvos} acoes={acoes()} />)
    const a = screen.getByRole('link', { name: 'Piso A' })
    expect(a.getAttribute('href')).toBe('https://loja.com/a')
    expect(a.getAttribute('target')).toBe('_blank')
    expect(a.getAttribute('rel')).toContain('noopener')
    expect(screen.getByText(/1\.299,90/)).toBeTruthy()
    expect(screen.queryByRole('link', { name: 'Piso B' })).toBeNull()
    expect(within(screen.getByText('Piso B').closest('li')!).getByRole('button', { name: 'Tirar o link Piso B' })).toBeTruthy()
  })

  it('tira um link salvo', async () => {
    const a = acoes()
    render(<LinksItem itemId="i1" nomeItem="Piso" links={salvos} acoes={a} />)
    fireEvent.click(screen.getByRole('button', { name: 'Tirar o link Piso A' }))
    await waitFor(() => expect(a.apagar).toHaveBeenCalledWith('l1'))
  })
})
