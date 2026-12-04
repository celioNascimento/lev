import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { LinhaLeituraKm } from './LinhaLeituraKm'

vi.mock('next/navigation', () => ({ useRouter: () => ({ refresh: vi.fn(), push: vi.fn() }) }))
vi.mock('@/app/veiculos/acoes', () => ({ apagarLeituraKmAcao: vi.fn() }))

describe('LinhaLeituraKm', () => {
  it('mostra a leitura e só apaga depois da confirmação', async () => {
    const apagar = vi.fn(async () => ({ ok: true as const }))
    render(<ul><LinhaLeituraKm veiculoId="v1" leitura={{ id: 'l1', data: '2026-11-01', km: 45000 }} apagar={apagar} /></ul>)
    expect(screen.getByText('45.000 km')).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: 'Apagar' }))
    expect(apagar).not.toHaveBeenCalled()
    fireEvent.click(screen.getByRole('button', { name: 'Sim, apagar' }))
    await waitFor(() => expect(apagar).toHaveBeenCalledWith({ veiculoId: 'v1', id: 'l1' }))
  })
})
