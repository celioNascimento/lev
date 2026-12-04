import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { AcoesCompras } from '@/hooks/useCompras'
import type { ItemCompra } from '@/lib/quadro/compras'
import { QuadroCompras } from './QuadroCompras'

const refresh = vi.fn()
vi.mock('next/navigation', () => ({ useRouter: () => ({ refresh }) }))
vi.mock('@/app/quadro/acoes', () => ({ adicionarCompraAcao: vi.fn(), marcarCompraAcao: vi.fn(), apagarCompraAcao: vi.fn(), limparCompradosAcao: vi.fn() }))

const item = (o: Partial<ItemCompra> & { id: string; nome: string }): ItemCompra => ({ loja: null, quantidade: null, comprado: false, compradoPor: null, criadaEm: '2026-12-01T10:00:00Z', ...o })
const ITENS = [item({ id: 'a', nome: 'Leite', loja: 'Mercado', quantidade: '2 caixas' }), item({ id: 'b', nome: 'Dipirona', loja: 'Farmácia' }), item({ id: 'c', nome: 'Pão', comprado: true })]

function acoes(): AcoesCompras {
  return {
    adicionar: vi.fn(async () => ({ ok: true as const })),
    marcar: vi.fn(async () => ({ ok: true as const })),
    apagar: vi.fn(async () => ({ ok: true as const })),
    limpar: vi.fn(async () => ({ ok: true as const })),
  }
}

beforeEach(() => refresh.mockClear())
afterEach(cleanup)

describe('QuadroCompras', () => {
  it('mostra a lista agrupada por loja e os já comprados', () => {
    render(<QuadroCompras itens={ITENS} papel="adulto" acoes={acoes()} />)
    expect(screen.getByRole('region', { name: 'Mercado' }).textContent).toContain('Leite')
    expect(screen.getByRole('region', { name: 'Farmácia' }).textContent).toContain('Dipirona')
    expect(screen.getByRole('region', { name: 'Já comprados' }).textContent).toContain('Pão')
  })

  it('adiciona um item e limpa o nome, mantendo a loja', async () => {
    const a = acoes()
    render(<QuadroCompras itens={[]} papel="filho" acoes={a} />)
    fireEvent.change(screen.getByLabelText('O que falta comprar'), { target: { value: 'Arroz' } })
    fireEvent.change(screen.getByLabelText('Loja'), { target: { value: 'Mercado' } })
    fireEvent.click(screen.getByRole('button', { name: 'Adicionar à lista' }))
    await waitFor(() => expect(a.adicionar).toHaveBeenCalledWith({ nome: 'Arroz', loja: 'Mercado', quantidade: '' }))
    await waitFor(() => expect((screen.getByLabelText('O que falta comprar') as HTMLInputElement).value).toBe(''))
    expect((screen.getByLabelText('Loja') as HTMLInputElement).value).toBe('Mercado')
    expect(refresh).toHaveBeenCalled()
  })

  it('marca, desmarca, apaga e limpa os comprados', async () => {
    const a = acoes()
    render(<QuadroCompras itens={ITENS} papel="adulto" acoes={a} />)
    fireEvent.click(screen.getByRole('checkbox', { name: /Leite/ }))
    await waitFor(() => expect(a.marcar).toHaveBeenCalledWith({ id: 'a', comprado: true }))
    fireEvent.click(screen.getByRole('checkbox', { name: /Pão/ }))
    await waitFor(() => expect(a.marcar).toHaveBeenCalledWith({ id: 'c', comprado: false }))
    fireEvent.click(screen.getByRole('button', { name: 'Apagar Dipirona' }))
    await waitFor(() => expect(a.apagar).toHaveBeenCalledWith('b'))
    fireEvent.click(screen.getByRole('button', { name: 'Limpar comprados' }))
    await waitFor(() => expect(a.limpar).toHaveBeenCalled())
  })

  it('mostra o aviso quando o servidor recusa', async () => {
    const a = acoes()
    a.adicionar = vi.fn(async () => ({ ok: false as const, erro: 'A lista está cheia.' }))
    render(<QuadroCompras itens={[]} papel="adulto" acoes={a} />)
    fireEvent.change(screen.getByLabelText('O que falta comprar'), { target: { value: 'Arroz' } })
    fireEvent.click(screen.getByRole('button', { name: 'Adicionar à lista' }))
    expect((await screen.findByRole('alert')).textContent).toBe('A lista está cheia.')
  })

  it('o tablet só vê: sem formulário, sem caixas de marcar e sem apagar', () => {
    render(<QuadroCompras itens={ITENS} papel="quadro" acoes={acoes()} />)
    expect(screen.getByText('Leite')).toBeTruthy()
    expect(screen.queryByRole('button', { name: 'Adicionar à lista' })).toBeNull()
    expect(screen.queryByRole('checkbox')).toBeNull()
    expect(screen.queryByRole('button', { name: /Apagar/ })).toBeNull()
    expect(screen.queryByRole('button', { name: 'Limpar comprados' })).toBeNull()
  })

  it('lista vazia explica o que fazer', () => {
    render(<QuadroCompras itens={[]} papel="adulto" acoes={acoes()} />)
    expect(screen.getByText(/A lista está vazia/)).toBeTruthy()
  })
})
