import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { AdicionarItem } from './AdicionarItem'

vi.mock('next/navigation', () => ({ useRouter: () => ({ refresh: vi.fn(), push: vi.fn() }) }))
vi.mock('@/app/projetos/acoes', () => ({ criarItemProjetoAcao: vi.fn() }))

type Callback = (entradas: { isIntersecting: boolean }[]) => void
let avisar: Callback = () => {}
function simularObservador() {
  vi.stubGlobal('IntersectionObserver', class {
    constructor(cb: Callback) { avisar = cb }
    observe() {}
    disconnect() {}
  })
}
const sairDaTela = () => waitFor(() => avisar([{ isIntersecting: false }]))

afterEach(() => vi.unstubAllGlobals())

describe('AdicionarItem', () => {
  it('mostra só o botão de cima enquanto ele está à vista', () => {
    simularObservador()
    render(<AdicionarItem projetoId="p1" />)
    expect(screen.getByRole('button', { name: '+ Adicionar item' })).toBeTruthy()
    expect(screen.queryByRole('button', { name: 'Adicionar item' })).toBeNull()
  })

  it('ao rolar e o botão sair da tela, aparece o botão redondo; ao voltar, ele some', async () => {
    simularObservador()
    render(<AdicionarItem projetoId="p1" />)
    await sairDaTela()
    expect(await screen.findByRole('button', { name: 'Adicionar item' })).toBeTruthy()
    avisar([{ isIntersecting: true }])
    await waitFor(() => expect(screen.queryByRole('button', { name: 'Adicionar item' })).toBeNull())
  })

  it('o botão redondo abre o mesmo formulário e some enquanto a janela está aberta', async () => {
    simularObservador()
    render(<AdicionarItem projetoId="p1" />)
    await sairDaTela()
    fireEvent.click(await screen.findByRole('button', { name: 'Adicionar item' }))
    expect(screen.getByRole('dialog', { name: 'Novo item do orçamento' })).toBeTruthy()
    // dentro da janela só existe o botão de enviar, que tem o mesmo nome
    expect(screen.getAllByRole('button', { name: 'Adicionar item' })).toHaveLength(1)
  })

  it('cria o item, limpa e fecha a janela', async () => {
    simularObservador()
    const criar = vi.fn(async () => ({ ok: true as const }))
    render(<AdicionarItem projetoId="p1" criar={criar} />)
    fireEvent.click(screen.getByRole('button', { name: '+ Adicionar item' }))
    fireEvent.change(screen.getByLabelText('Nome do item'), { target: { value: 'Pintura' } })
    fireEvent.click(screen.getByRole('button', { name: 'Adicionar item' }))
    await waitFor(() => expect(criar).toHaveBeenCalledWith({ projetoId: 'p1', nome: 'Pintura' }))
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
  })

  it('mantém a janela aberta e mostra o erro quando não dá para criar', async () => {
    simularObservador()
    const criar = vi.fn(async () => ({ ok: false as const, erro: 'Já existe um item com esse nome.' }))
    render(<AdicionarItem projetoId="p1" criar={criar} />)
    fireEvent.click(screen.getByRole('button', { name: '+ Adicionar item' }))
    fireEvent.change(screen.getByLabelText('Nome do item'), { target: { value: 'Pintura' } })
    fireEvent.click(screen.getByRole('button', { name: 'Adicionar item' }))
    expect((await screen.findByRole('alert')).textContent).toBe('Já existe um item com esse nome.')
    expect(screen.getByRole('dialog')).toBeTruthy()
  })

  it('Cancelar e Esc fecham a janela sem criar nada', () => {
    simularObservador()
    const criar = vi.fn()
    render(<AdicionarItem projetoId="p1" criar={criar} />)
    fireEvent.click(screen.getByRole('button', { name: '+ Adicionar item' }))
    fireEvent.click(screen.getByRole('button', { name: 'Cancelar' }))
    expect(screen.queryByRole('dialog')).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: '+ Adicionar item' }))
    fireEvent.keyDown(screen.getByRole('dialog'), { key: 'Escape' })
    expect(screen.queryByRole('dialog')).toBeNull()
    expect(criar).not.toHaveBeenCalled()
  })

  it('sem IntersectionObserver no navegador, o botão redondo nunca aparece e o de cima segue funcionando', () => {
    vi.stubGlobal('IntersectionObserver', undefined)
    render(<AdicionarItem projetoId="p1" />)
    fireEvent.click(screen.getByRole('button', { name: '+ Adicionar item' }))
    expect(screen.getByRole('dialog')).toBeTruthy()
  })
})
