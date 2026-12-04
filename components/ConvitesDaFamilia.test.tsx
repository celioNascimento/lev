import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { AcoesConvites } from '@/hooks/useConvites'
import { ConvitesDaFamilia } from './ConvitesDaFamilia'

const refresh = vi.fn()
vi.mock('next/navigation', () => ({ useRouter: () => ({ refresh }) }))
vi.mock('@/app/familia/acoes', () => ({ criarConviteAcao: vi.fn(), cancelarConviteAcao: vi.fn() }))

const AGORA = '2026-12-04T12:00:00Z'
const convite = { id: 'c1', nome: 'Caio', expiraEm: '2026-12-06T10:00:00Z', usadoEm: null, revogadoEm: null, criadoEm: '' }

function acoes(): AcoesConvites {
  return { criar: vi.fn(async () => ({ ok: true as const, codigo: 'ABCDEFGHJKLMNPQRSTUV', expiraEm: '2026-12-06T12:00:00Z' })), cancelar: vi.fn(async () => ({ ok: true as const })) }
}

beforeEach(() => { refresh.mockClear(); window.confirm = vi.fn(() => true) })
afterEach(cleanup)

describe('ConvitesDaFamilia', () => {
  it('cria o convite e mostra o link uma vez', async () => {
    const a = acoes()
    render(<ConvitesDaFamilia convites={[]} agora={AGORA} acoes={a} />)
    fireEvent.click(screen.getByRole('button', { name: 'Convidar um adulto' }))
    fireEvent.change(screen.getByLabelText('Nome de quem vai receber'), { target: { value: 'Ana' } })
    fireEvent.click(screen.getByRole('button', { name: 'Criar convite' }))
    await waitFor(() => expect(a.criar).toHaveBeenCalledWith({ nome: 'Ana' }))
    const status = await screen.findByRole('status')
    expect(status.textContent).toContain('/convite/ABCDEFGHJKLMNPQRSTUV')
    expect(status.textContent).toContain('não aparece de novo')
  })
  it('lista os convites esperando com o prazo e cancela', async () => {
    const a = acoes()
    render(<ConvitesDaFamilia convites={[convite]} agora={AGORA} acoes={a} />)
    expect(screen.getByText('Vale por mais 46 h')).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: 'Cancelar' }))
    await waitFor(() => expect(a.cancelar).toHaveBeenCalledWith('c1'))
  })
  it('mostra a recusa do servidor', async () => {
    const a = acoes()
    a.criar = vi.fn(async () => ({ ok: false as const, erro: 'Há convites demais esperando.' }))
    render(<ConvitesDaFamilia convites={[]} agora={AGORA} acoes={a} />)
    fireEvent.click(screen.getByRole('button', { name: 'Convidar um adulto' }))
    fireEvent.change(screen.getByLabelText('Nome de quem vai receber'), { target: { value: 'Ana' } })
    fireEvent.click(screen.getByRole('button', { name: 'Criar convite' }))
    expect((await screen.findByRole('alert')).textContent).toContain('convites demais')
  })
})
