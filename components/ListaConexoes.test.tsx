import { act, cleanup, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { ListaConexoes } from './ListaConexoes'

const refresh = vi.fn()
vi.mock('next/navigation', () => ({ useRouter: () => ({ refresh }) }))

afterEach(() => { cleanup(); refresh.mockClear(); vi.useRealTimers() })

const pronto = { id: 'a', titulo: 'Conta Itaú', estado: 'pronto' as const, texto: 'Pronto · atualizado hoje às 16:50' }
const carregando = { id: 'b', titulo: 'MeuPluggy', estado: 'carregando' as const, texto: 'Carregando os dados… pode levar alguns minutos. Você pode fechar a tela.' }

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
})
