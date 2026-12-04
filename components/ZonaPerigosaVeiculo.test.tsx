import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { ZonaPerigosaVeiculo } from './ZonaPerigosaVeiculo'

const push = vi.fn()
vi.mock('next/navigation', () => ({ useRouter: () => ({ refresh: vi.fn(), push }) }))
vi.mock('@/app/veiculos/acoes', () => ({ apagarVeiculoAcao: vi.fn() }))

const veiculo = { id: 'v1', apelido: 'Argo' }

describe('ZonaPerigosaVeiculo', () => {
  beforeEach(() => push.mockClear())

  it('explica o que some e não apaga sem confirmar', () => {
    const apagar = vi.fn(async () => ({ ok: true as const }))
    render(<ZonaPerigosaVeiculo veiculo={veiculo} apagar={apagar} />)
    expect(screen.getByText(/prefira arquivar/)).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: 'Apagar veículo' }))
    expect(apagar).not.toHaveBeenCalled()
    expect(screen.getByText(/Apagar “Argo” de vez\?/)).toBeTruthy()
  })

  it('"Não, manter" volta atrás sem apagar', () => {
    const apagar = vi.fn(async () => ({ ok: true as const }))
    render(<ZonaPerigosaVeiculo veiculo={veiculo} apagar={apagar} />)
    fireEvent.click(screen.getByRole('button', { name: 'Apagar veículo' }))
    fireEvent.click(screen.getByRole('button', { name: 'Não, manter' }))
    expect(screen.getByRole('button', { name: 'Apagar veículo' })).toBeTruthy()
    expect(apagar).not.toHaveBeenCalled()
  })

  it('confirmando, apaga e volta para a lista', async () => {
    const apagar = vi.fn(async () => ({ ok: true as const }))
    render(<ZonaPerigosaVeiculo veiculo={veiculo} apagar={apagar} />)
    fireEvent.click(screen.getByRole('button', { name: 'Apagar veículo' }))
    fireEvent.click(screen.getByRole('button', { name: 'Sim, apagar o veículo' }))
    await waitFor(() => expect(apagar).toHaveBeenCalledWith('v1'))
    await waitFor(() => expect(push).toHaveBeenCalledWith('/veiculos'))
  })

  it('se falhar, mostra o erro e não sai da tela', async () => {
    const apagar = vi.fn(async () => ({ ok: false as const, erro: 'Veículo não encontrado.' }))
    render(<ZonaPerigosaVeiculo veiculo={veiculo} apagar={apagar} />)
    fireEvent.click(screen.getByRole('button', { name: 'Apagar veículo' }))
    fireEvent.click(screen.getByRole('button', { name: 'Sim, apagar o veículo' }))
    expect((await screen.findByRole('alert')).textContent).toBe('Veículo não encontrado.')
    expect(push).not.toHaveBeenCalled()
  })
})
