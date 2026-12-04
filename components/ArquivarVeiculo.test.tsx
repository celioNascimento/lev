import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { ArquivarVeiculo } from './ArquivarVeiculo'

vi.mock('next/navigation', () => ({ useRouter: () => ({ refresh: vi.fn(), push: vi.fn() }) }))
vi.mock('@/app/veiculos/acoes', () => ({ arquivarVeiculoAcao: vi.fn() }))

describe('ArquivarVeiculo', () => {
  it('veículo ativo: arquiva', async () => {
    const arquivar = vi.fn(async () => ({ ok: true as const }))
    render(<ArquivarVeiculo veiculo={{ id: 'v1', arquivado: false }} arquivar={arquivar} />)
    expect(screen.getByText(/histórico continua guardado/)).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: 'Arquivar veículo' }))
    await waitFor(() => expect(arquivar).toHaveBeenCalledWith({ id: 'v1', arquivado: true }))
  })

  it('veículo arquivado: desarquiva', async () => {
    const arquivar = vi.fn(async () => ({ ok: true as const }))
    render(<ArquivarVeiculo veiculo={{ id: 'v1', arquivado: true }} arquivar={arquivar} />)
    fireEvent.click(screen.getByRole('button', { name: 'Desarquivar' }))
    await waitFor(() => expect(arquivar).toHaveBeenCalledWith({ id: 'v1', arquivado: false }))
  })

  it('mostra o erro do servidor', async () => {
    const arquivar = vi.fn(async () => ({ ok: false as const, erro: 'Veículo não encontrado.' }))
    render(<ArquivarVeiculo veiculo={{ id: 'v1', arquivado: false }} arquivar={arquivar} />)
    fireEvent.click(screen.getByRole('button', { name: 'Arquivar veículo' }))
    expect((await screen.findByRole('alert')).textContent).toBe('Veículo não encontrado.')
  })
})
