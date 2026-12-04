import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { AcoesTablets } from '@/hooks/useTablets'
import type { MembroGestao } from '@/lib/familia/gestao'
import { TabletsDaFamilia } from './TabletsDaFamilia'

const refresh = vi.fn()
vi.mock('next/navigation', () => ({ useRouter: () => ({ refresh }) }))
vi.mock('@/app/familia/acoes', () => ({ criarCodigoDoTabletAcao: vi.fn(), desligarTabletAcao: vi.fn() }))

const sala: MembroGestao = { userId: 'tab1', nome: 'Tablet da sala', papel: 'quadro', podeGerir: false }

function acoes(): AcoesTablets {
  return {
    criarCodigo: vi.fn(async () => ({ ok: true as const, codigo: 'ABCD-EFGH', nome: 'Cozinha', expiraEm: '2026-12-04T12:10:00Z' })),
    desligar: vi.fn(async () => ({ ok: true as const })),
  }
}

beforeEach(() => {
  refresh.mockClear()
  window.confirm = vi.fn(() => true)
})
afterEach(cleanup)

describe('TabletsDaFamilia', () => {
  it('pede o nome, gera o código e mostra uma vez', async () => {
    const a = acoes()
    render(<TabletsDaFamilia tablets={[]} acoes={a} />)
    fireEvent.click(screen.getByRole('button', { name: 'Parear um tablet' }))
    fireEvent.change(screen.getByLabelText(/Nome do tablet/), { target: { value: 'Cozinha' } })
    fireEvent.click(screen.getByRole('button', { name: 'Gerar código' }))
    await waitFor(() => expect(a.criarCodigo).toHaveBeenCalledWith({ nome: 'Cozinha' }))
    const status = await screen.findByRole('status')
    expect(status.textContent).toContain('ABCD-EFGH')
    expect(status.textContent).toContain('/tablet')
    expect(status.textContent).toContain('não aparece de novo')
    expect(status.textContent).toContain('10 minutos')
  })
  it('lista os tablets pareados e desliga com um toque (depois de confirmar)', async () => {
    const a = acoes()
    render(<TabletsDaFamilia tablets={[sala]} acoes={a} />)
    expect(screen.getByText('Tablet da sala')).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: 'Desligar' }))
    await waitFor(() => expect(a.desligar).toHaveBeenCalledWith('tab1'))
    await waitFor(() => expect(refresh).toHaveBeenCalled())
  })
  it('não desliga se a pessoa não confirmar', () => {
    const a = acoes()
    window.confirm = vi.fn(() => false)
    render(<TabletsDaFamilia tablets={[sala]} acoes={a} />)
    fireEvent.click(screen.getByRole('button', { name: 'Desligar' }))
    expect(a.desligar).not.toHaveBeenCalled()
  })
  it('com 3 tablets o botão de parear fica travado', () => {
    const tres = [sala, { ...sala, userId: 't2' }, { ...sala, userId: 't3' }]
    render(<TabletsDaFamilia tablets={tres} acoes={acoes()} />)
    expect((screen.getByRole('button', { name: 'Parear um tablet' }) as HTMLButtonElement).disabled).toBe(true)
    expect(screen.getByText(/já tem 3 tablets/)).toBeTruthy()
  })
  it('mostra a recusa do servidor', async () => {
    const a = acoes()
    a.criarCodigo = vi.fn(async () => ({ ok: false as const, erro: 'Dê um nome ao tablet.' }))
    render(<TabletsDaFamilia tablets={[]} acoes={a} />)
    fireEvent.click(screen.getByRole('button', { name: 'Parear um tablet' }))
    fireEvent.click(screen.getByRole('button', { name: 'Gerar código' }))
    expect((await screen.findByRole('alert')).textContent).toContain('Dê um nome')
  })
})
