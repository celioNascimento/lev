import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { ListaConexoes } from './ListaConexoes'

const refresh = vi.fn()
vi.mock('next/navigation', () => ({ useRouter: () => ({ refresh }) }))
vi.mock('@/app/contas/acoes', () => ({ removerConexaoAcao: vi.fn(), registrarConsentimentoBancoAcao: vi.fn(), retirarConsentimentoBancoAcao: vi.fn() }))

afterEach(() => { cleanup(); refresh.mockClear(); vi.useRealTimers() })

const pronto = { id: 'a', titulo: 'Conta Itaú', estado: 'pronto' as const, texto: 'Pronto · atualizado hoje às 16:50', podeRemover: false }
const carregando = { id: 'b', titulo: 'MeuPluggy', estado: 'carregando' as const, texto: 'Carregando os dados… pode levar alguns minutos. Você pode fechar a tela.', podeRemover: false }

describe('ListaConexoes', () => {
  it('mostra o nome e o estado de cada banco', () => {
    render(<ListaConexoes conexoes={[pronto, carregando]} />)
    expect(screen.getByText('Conta Itaú')).toBeTruthy()
    expect(screen.getByText(/Pronto · atualizado hoje/)).toBeTruthy()
    expect(screen.getByRole('status').textContent).toMatch(/Carregando os dados/)
  })

  it('sem bancos conectados, não desenha nada', () => {
    const { container } = render(<ListaConexoes conexoes={[]} />)
    expect(container.innerHTML).toBe('')
  })

  it('enquanto algum banco carrega, recarrega a tela a cada 15 segundos', () => {
    vi.useFakeTimers()
    render(<ListaConexoes conexoes={[carregando]} />)
    expect(refresh).not.toHaveBeenCalled()
    act(() => { vi.advanceTimersByTime(15_000) })
    expect(refresh).toHaveBeenCalledTimes(1)
    act(() => { vi.advanceTimersByTime(30_000) })
    expect(refresh).toHaveBeenCalledTimes(3)
  })

  it('quando todos estão prontos, não recarrega', () => {
    vi.useFakeTimers()
    render(<ListaConexoes conexoes={[pronto]} />)
    act(() => { vi.advanceTimersByTime(60_000) })
    expect(refresh).not.toHaveBeenCalled()
  })

  describe('remover conexão que nunca carregou', () => {
    const vazia = { ...carregando, id: 'c9', podeRemover: true }

    it('só aparece o botão quando pode remover', () => {
      render(<ListaConexoes conexoes={[pronto, vazia]} />)
      expect(screen.getAllByRole('button', { name: 'Remover esta conexão' })).toHaveLength(1)
    })

    it('pede confirmação, remove e recarrega; cancelar não chama nada', async () => {
      const remover = vi.fn(async () => ({ ok: true as const }))
      render(<ListaConexoes conexoes={[vazia]} remover={remover} />)
      fireEvent.click(screen.getByRole('button', { name: 'Remover esta conexão' }))
      fireEvent.click(screen.getByRole('button', { name: 'Cancelar' }))
      expect(remover).not.toHaveBeenCalled()
      fireEvent.click(screen.getByRole('button', { name: 'Remover esta conexão' }))
      fireEvent.click(screen.getByRole('button', { name: 'Sim, remover' }))
      await waitFor(() => expect(remover).toHaveBeenCalledWith({ conexaoId: 'c9' }))
      await waitFor(() => expect(refresh).toHaveBeenCalled())
    })

    it('mostra o erro do servidor', async () => {
      const remover = vi.fn(async () => ({ ok: false as const, erro: 'Essa conexão já carregou dados e não pode ser removida por aqui.' }))
      render(<ListaConexoes conexoes={[vazia]} remover={remover} />)
      fireEvent.click(screen.getByRole('button', { name: 'Remover esta conexão' }))
      fireEvent.click(screen.getByRole('button', { name: 'Sim, remover' }))
      await waitFor(() => expect(screen.getByRole('alert').textContent).toMatch(/já carregou dados/))
    })
  })
})
