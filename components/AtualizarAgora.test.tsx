import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { AtualizarAgora } from './AtualizarAgora'

const refresh = vi.fn()
vi.mock('next/navigation', () => ({ useRouter: () => ({ refresh }) }))
vi.mock('@/app/contas/acoes', () => ({ atualizarAgoraAcao: vi.fn() }))

afterEach(() => { cleanup(); refresh.mockClear(); vi.useRealTimers() })

const botao = () => screen.getByRole('button', { name: /Atualizar agora|Pedindo/ }) as HTMLButtonElement

describe('AtualizarAgora', () => {
  it('pede a leitura, avisa que pode fechar a tela e recarrega depois de 10, 30 e 60 segundos', async () => {
    vi.useFakeTimers()
    const acao = vi.fn(async () => ({ ok: true as const }))
    render(<AtualizarAgora acao={acao} />)
    await act(async () => { fireEvent.click(botao()) })
    expect(acao).toHaveBeenCalledTimes(1)
    expect(screen.getByRole('status').textContent).toMatch(/Você pode fechar a tela/)
    refresh.mockClear()
    act(() => { vi.advanceTimersByTime(10_000) })
    expect(refresh).toHaveBeenCalledTimes(1)
    act(() => { vi.advanceTimersByTime(50_000) })
    expect(refresh).toHaveBeenCalledTimes(3)
    act(() => { vi.advanceTimersByTime(120_000) })
    expect(refresh).toHaveBeenCalledTimes(3)
  })

  it('mostra o erro e deixa tentar de novo', async () => {
    const acao = vi.fn(async () => ({ ok: false as const, erro: 'Não foi possível atualizar agora.' }))
    render(<AtualizarAgora acao={acao} />)
    fireEvent.click(botao())
    await waitFor(() => expect(screen.getByRole('alert').textContent).toMatch(/Não foi possível/))
    expect(botao().disabled).toBe(false)
  })

  it('erro inesperado vira mensagem simples', async () => {
    const acao = vi.fn(async () => { throw new Error('boom') })
    render(<AtualizarAgora acao={acao} />)
    fireEvent.click(botao())
    await waitFor(() => expect(screen.getByRole('alert').textContent).toMatch(/Tente de novo/))
  })

  it('enquanto pede, o botão fica desligado (sem pedido duplo)', async () => {
    let soltar: (v: { ok: true }) => void = () => {}
    const acao = vi.fn(() => new Promise<{ ok: true }>((r) => { soltar = r }))
    render(<AtualizarAgora acao={acao} />)
    fireEvent.click(botao())
    await waitFor(() => expect(botao().disabled).toBe(true))
    fireEvent.click(botao())
    expect(acao).toHaveBeenCalledTimes(1)
    await act(async () => { soltar({ ok: true }) })
  })
})
