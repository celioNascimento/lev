import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'

const refresh = vi.fn()
vi.mock('next/navigation', () => ({ useRouter: () => ({ refresh }) }))
vi.mock('@/app/contas/acoes', () => ({ marcarRendaAcao: vi.fn(), desmarcarRendaAcao: vi.fn() }))

import { MarcarRenda } from './MarcarRenda'

const linha = { id: 'a1', descricao: 'Salário' }

describe('MarcarRenda', () => {
  it('marca como renda e recarrega os dados', async () => {
    const marcar = vi.fn(async () => ({ ok: true as const }))
    render(<MarcarRenda linha={{ ...linha, renda: false }} acoes={{ marcar, desmarcar: vi.fn() }} />)
    await userEvent.click(screen.getByRole('button', { name: /É renda/ }))
    expect(marcar).toHaveBeenCalledWith({ transacaoId: 'a1' })
    expect(refresh).toHaveBeenCalled()
  })
  it('já marcada: oferece tirar de renda', async () => {
    const desmarcar = vi.fn(async () => ({ ok: true as const }))
    render(<MarcarRenda linha={{ ...linha, renda: true }} acoes={{ marcar: vi.fn(), desmarcar }} />)
    await userEvent.click(screen.getByRole('button', { name: /Tirar de renda/ }))
    expect(desmarcar).toHaveBeenCalledWith({ transacaoId: 'a1' })
  })
  it('mostra o erro e não recarrega', async () => {
    refresh.mockClear()
    render(<MarcarRenda linha={{ ...linha, renda: false }} acoes={{ marcar: async () => ({ ok: false, erro: 'Sem acesso.' }), desmarcar: vi.fn() }} />)
    await userEvent.click(screen.getByRole('button', { name: /É renda/ }))
    expect((await screen.findByRole('alert')).textContent).toBe('Sem acesso.')
    expect(refresh).not.toHaveBeenCalled()
  })
})
