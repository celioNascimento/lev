import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { FormLeituraKm } from './FormLeituraKm'

vi.mock('next/navigation', () => ({ useRouter: () => ({ refresh: vi.fn(), push: vi.fn() }) }))
vi.mock('@/app/veiculos/acoes', () => ({ registrarKmAcao: vi.fn() }))

describe('FormLeituraKm', () => {
  it('envia a data e o km, limpa o campo e avisa que salvou', async () => {
    const registrar = vi.fn(async () => ({ ok: true as const }))
    const aoSalvar = vi.fn()
    render(<FormLeituraKm veiculoId="v1" hoje="2026-12-04" registrar={registrar} aoSalvar={aoSalvar} />)
    fireEvent.change(screen.getByLabelText('Km do painel'), { target: { value: '46.000' } })
    fireEvent.click(screen.getByRole('button', { name: 'Salvar km' }))
    await waitFor(() => expect(registrar).toHaveBeenCalledWith({ veiculoId: 'v1', data: '2026-12-04', km: '46.000' }))
    await waitFor(() => expect((screen.getByLabelText('Km do painel') as HTMLInputElement).value).toBe(''))
    expect(aoSalvar).toHaveBeenCalled()
  })

  it('mostra a mensagem quando o km é menor que o último', async () => {
    const registrar = vi.fn(async () => ({ ok: false as const, erro: 'O km não pode ser menor que 45.400 (registrado em 10/11/2026).' }))
    render(<FormLeituraKm veiculoId="v1" hoje="2026-12-04" registrar={registrar} />)
    fireEvent.change(screen.getByLabelText('Km do painel'), { target: { value: '100' } })
    fireEvent.click(screen.getByRole('button', { name: 'Salvar km' }))
    expect((await screen.findByRole('alert')).textContent).toContain('não pode ser menor')
    expect((screen.getByLabelText('Km do painel') as HTMLInputElement).value).toBe('100')
  })
})
