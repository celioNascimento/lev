import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'

vi.mock('next/navigation', () => ({ useRouter: () => ({ refresh: () => {}, push: () => {} }) }))
vi.mock('@/app/contas/acoes', () => ({ criarTagAcao: vi.fn(), atualizarTagAcao: vi.fn(), apagarTagAcao: vi.fn(), marcarComTagAcao: vi.fn(), tirarDaTagAcao: vi.fn() }))

import { ListaComprasDaTag, SugestoesDaTag } from './ComprasDaTag'
import { BotaoApagarTag, FormTag } from './FormTag'
import { PainelTag } from './PainelTag'
import { PainelTags } from './PainelTags'
import type { CompraDaTag, Tag } from '@/lib/financas/tags'

const tag: Tag = { id: 'tag-1', nome: 'Viagem Gramado', foraDaMedia: true, inicio: '2026-11-20', fim: '2026-11-23' }
const compra = (o: Partial<CompraDaTag> = {}): CompraDaTag => ({ id: 'c1', descricao: 'HOTEL SERRA', dia: '2026-11-20', valor: 800, grupo: 'Casa e contas', ...o })

describe('PainelTags', () => {
  it('lista as tags com total, período e "fora da média"', () => {
    render(<PainelTags itens={[{ tag, total: 950, quantidade: 3 }]} />)
    const link = screen.getByRole('link', { name: /Viagem Gramado/ })
    expect(link.getAttribute('href')).toBe('/contas/tags/tag-1')
    expect(link.textContent).toContain('3 compras')
    expect(link.textContent).toContain('fora da média')
    expect(link.textContent).toMatch(/950,00/)
    expect(screen.getByRole('button', { name: 'Criar tag' })).toBeTruthy()
  })
  it('sem tags, orienta a criar', () => {
    render(<PainelTags itens={[]} />)
    expect(screen.getByText(/Nenhuma ainda/)).toBeTruthy()
  })
})

describe('PainelTag', () => {
  const resumo = { compras: [compra(), compra({ id: 'c2', descricao: 'ALMOCO', valor: 150, grupo: 'Comer fora' })], total: 950, quantidade: 2, maior: 800, porGrupo: [{ grupo: 'Casa e contas', total: 800 }, { grupo: 'Comer fora', total: 150 }] }
  it('mostra o trio (compras, total em destaque, maior), as compras e a divisão por categoria', () => {
    render(<PainelTag tag={tag} resumo={resumo} sugestoes={[]} />)
    expect(screen.getByRole('heading', { level: 1, name: 'Viagem Gramado' })).toBeTruthy()
    expect(screen.getByText('Total gasto').nextElementSibling?.className).toContain('text-xl')
    expect(screen.getByText('Total gasto').nextElementSibling?.textContent).toMatch(/950,00/)
    expect(screen.getByText('Compras').nextElementSibling?.textContent).toBe('2')
    expect(within(screen.getByRole('region', { name: 'Por categoria' })).getByText(/Comer fora/)).toBeTruthy()
    expect(screen.getByText(/não entram nas médias/)).toBeTruthy()
    expect(screen.queryByRole('region', { name: 'Compras sugeridas' })).toBeNull()
  })
  it('com sugestões do período, mostra o bloco para confirmar', () => {
    render(<PainelTag tag={tag} resumo={{ ...resumo, compras: [], quantidade: 0, total: 0, maior: 0, porGrupo: [] }} sugestoes={[compra()]} />)
    expect(screen.getByRole('region', { name: 'Compras sugeridas' })).toBeTruthy()
    expect(screen.getByText('Nenhuma compra ainda.')).toBeTruthy()
  })
})

describe('SugestoesDaTag', () => {
  it('vem tudo marcado; desmarcar tira da soma e só as marcadas são enviadas', async () => {
    const acao = vi.fn(async () => ({ ok: true as const }))
    const u = userEvent.setup()
    render(<SugestoesDaTag tagId="tag-1" compras={[compra(), compra({ id: 'c2', descricao: 'FARMACIA', valor: 50 })]} acao={acao} />)
    expect(screen.getByRole('button', { name: /Adicionar 2 compras/ })).toBeTruthy()
    await u.click(screen.getByRole('checkbox', { name: /FARMACIA/ }))
    const botao = screen.getByRole('button', { name: /Adicionar 1 compra/ })
    expect(botao.textContent).toMatch(/800,00/)
    await u.click(botao)
    expect(acao).toHaveBeenCalledWith({ tagId: 'tag-1', transacaoIds: ['c1'] })
  })
  it('sem nenhuma marcada, o botão fica desligado', async () => {
    const u = userEvent.setup()
    render(<SugestoesDaTag tagId="tag-1" compras={[compra()]} acao={vi.fn()} />)
    await u.click(screen.getByRole('checkbox'))
    expect((screen.getByRole('button', { name: /Adicionar 0 compras/ }) as HTMLButtonElement).disabled).toBe(true)
  })
})

describe('ListaComprasDaTag', () => {
  it('tira uma compra da tag', async () => {
    const acao = vi.fn(async () => ({ ok: true as const }))
    const u = userEvent.setup()
    render(<ListaComprasDaTag tagId="tag-1" compras={[compra()]} acao={acao} />)
    await u.click(screen.getByRole('button', { name: /Tirar da tag/ }))
    expect(acao).toHaveBeenCalledWith({ tagId: 'tag-1', transacaoIds: ['c1'] })
  })
})

describe('FormTag e apagar', () => {
  it('cria com nome, período e fora da média', async () => {
    const acao = vi.fn(async () => ({ ok: true as const }))
    const u = userEvent.setup()
    render(<FormTag acao={acao} />)
    await u.type(screen.getByLabelText('Nome da tag'), 'Aniversário da mãe')
    await u.click(screen.getByRole('checkbox', { name: /Fora da média/ }))
    await u.click(screen.getByRole('button', { name: 'Criar tag' }))
    expect(acao).toHaveBeenCalledWith({ nome: 'Aniversário da mãe', foraDaMedia: true, inicio: '', fim: '' })
    expect((screen.getByLabelText('Nome da tag') as HTMLInputElement).value).toBe('')
  })
  it('ao ajustar, vem preenchido', () => {
    render(<FormTag tag={tag} acao={vi.fn()} />)
    expect((screen.getByLabelText('Nome da tag') as HTMLInputElement).value).toBe('Viagem Gramado')
    expect((screen.getByLabelText('Primeiro dia') as HTMLInputElement).value).toBe('2026-11-20')
    expect((screen.getByRole('checkbox', { name: /Fora da média/ }) as HTMLInputElement).checked).toBe(true)
  })
  it('apagar pede confirmação e explica que as compras ficam', async () => {
    const acao = vi.fn(async () => ({ ok: true as const }))
    const u = userEvent.setup()
    render(<BotaoApagarTag tag={tag} acao={acao} />)
    await u.click(screen.getByRole('button', { name: 'Apagar a tag' }))
    expect(acao).not.toHaveBeenCalled()
    expect(screen.getByText(/As compras continuam onde estão/)).toBeTruthy()
    await u.click(screen.getByRole('button', { name: 'Apagar' }))
    expect(acao).toHaveBeenCalledWith({ tagId: 'tag-1' })
  })
})
