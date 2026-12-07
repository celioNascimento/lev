import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { LinhaAtualizarSaldos } from './LinhaAtualizarSaldos'

const refresh = vi.fn()
vi.mock('next/navigation', () => ({ useRouter: () => ({ refresh }) }))
vi.mock('@/app/contas/acoes', () => ({ atualizarAgoraAcao: vi.fn() }))

afterEach(() => { cleanup(); refresh.mockClear(); vi.useRealTimers() })

describe('LinhaAtualizarSaldos', () => {
  it('pede a leitura, mostra "Pedido enviado" e recarrega a tela depois', async () => {
    vi.useFakeTimers()
    const acao = vi.fn(async () => ({ ok: true as const }))
    render(<LinhaAtualizarSaldos acao={acao} />)
    await act(async () => { fireEvent.click(screen.getByRole('button', { name: /Atualizar saldos/ })) })
    expect(acao).toHaveBeenCalledTimes(1)
    expect(screen.getByRole('button', { name: /Pedido enviado/ })).toBeTruthy()
    refresh.mockClear()
    act(() => { vi.advanceTimersByTime(10_000) })
    expect(refresh).toHaveBeenCalledTimes(1)
  })

  it('não pede duas vezes enquanto espera a resposta', async () => {
    let soltar: (v: { ok: true }) => void = () => {}
    const acao = vi.fn(() => new Promise<{ ok: true }>((r) => { soltar = r }))
    render(<LinhaAtualizarSaldos acao={acao} />)
    fireEvent.click(screen.getByRole('button', { name: /Atualizar saldos/ }))
    fireEvent.click(screen.getByRole('button', { name: /Pedindo/ }))
    expect(acao).toHaveBeenCalledTimes(1)
    await act(async () => { soltar({ ok: true }) })
  })

  it('mostra o erro e deixa tentar de novo', async () => {
    const acao = vi.fn(async () => ({ ok: false as const, erro: 'Só adultos da família podem atualizar os saldos.' }))
    render(<LinhaAtualizarSaldos acao={acao} />)
    fireEvent.click(screen.getByRole('button', { name: /Atualizar saldos/ }))
    await waitFor(() => expect(screen.getByRole('alert').textContent).toMatch(/Só adultos/))
    expect(screen.getByRole('button', { name: /Atualizar saldos/ })).toBeTruthy()
  })
})
