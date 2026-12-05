import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { ConsentimentoDaConexao } from './ConsentimentoDaConexao'

const refresh = vi.fn()
vi.mock('next/navigation', () => ({ useRouter: () => ({ refresh }) }))
vi.mock('@/app/contas/acoes', () => ({ registrarConsentimentoBancoAcao: vi.fn(), retirarConsentimentoBancoAcao: vi.fn() }))

afterEach(() => { cleanup(); refresh.mockClear() })

const acoes = (o: { registrar?: unknown; retirar?: unknown } = {}) => ({
  registrar: vi.fn(async () => (o.registrar ?? { ok: true as const })),
  retirar: vi.fn(async () => (o.retirar ?? { ok: true as const })),
}) as never

describe('ConsentimentoDaConexao', () => {
  it('registrado: oferece retirar e só retira depois de confirmar', async () => {
    const a = acoes()
    render(<ConsentimentoDaConexao conexaoId="c1" estado="registrado" acoes={a} />)
    expect(screen.getByText('Autorização registrada.')).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: 'Retirar autorização' }))
    expect((a as { retirar: ReturnType<typeof vi.fn> }).retirar).not.toHaveBeenCalled()
    fireEvent.click(screen.getByRole('button', { name: 'Sim, retirar' }))
    await waitFor(() => expect((a as { retirar: ReturnType<typeof vi.fn> }).retirar).toHaveBeenCalledWith({ conexaoId: 'c1' }))
    await waitFor(() => expect(refresh).toHaveBeenCalled())
  })
  it('registrado: Cancelar não retira', () => {
    const a = acoes()
    render(<ConsentimentoDaConexao conexaoId="c1" estado="registrado" acoes={a} />)
    fireEvent.click(screen.getByRole('button', { name: 'Retirar autorização' }))
    fireEvent.click(screen.getByRole('button', { name: 'Cancelar' }))
    expect((a as { retirar: ReturnType<typeof vi.fn> }).retirar).not.toHaveBeenCalled()
  })
  it('sem autorização registrada: pede a caixa e registra', async () => {
    const a = acoes()
    render(<ConsentimentoDaConexao conexaoId="c1" estado="ausente" acoes={a} />)
    fireEvent.click(screen.getByRole('button', { name: 'Registrar minha autorização' }))
    expect(screen.getByRole('alert').textContent).toMatch(/autoriza/)
    expect((a as { registrar: ReturnType<typeof vi.fn> }).registrar).not.toHaveBeenCalled()
    fireEvent.click(screen.getByRole('checkbox', { name: /Autorizo o Levia/ }))
    fireEvent.click(screen.getByRole('button', { name: 'Registrar minha autorização' }))
    await waitFor(() => expect((a as { registrar: ReturnType<typeof vi.fn> }).registrar).toHaveBeenCalledWith({ conexaoId: 'c1', aceito: true }))
  })
  it('retirado: explica a pausa e oferece voltar a ler', () => {
    render(<ConsentimentoDaConexao conexaoId="c1" estado="retirado" acoes={acoes()} />)
    expect(screen.getByText(/Leitura pausada/)).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Autorizar e voltar a ler' })).toBeTruthy()
  })
  it('mostra a recusa do servidor', async () => {
    render(<ConsentimentoDaConexao conexaoId="c1" estado="registrado" acoes={acoes({ retirar: { ok: false, erro: 'Conexão não encontrada.' } })} />)
    fireEvent.click(screen.getByRole('button', { name: 'Retirar autorização' }))
    fireEvent.click(screen.getByRole('button', { name: 'Sim, retirar' }))
    expect((await screen.findByRole('alert')).textContent).toContain('não encontrada')
  })
})
