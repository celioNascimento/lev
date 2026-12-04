import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import type { AcoesAbastecimento } from '@/hooks/useFormAbastecimento'
import { FormAbastecimento } from './FormAbastecimento'

vi.mock('next/navigation', () => ({ useRouter: () => ({ refresh: vi.fn(), push: vi.fn() }) }))
vi.mock('@/app/veiculos/acoes', () => ({ registrarAbastecimentoAcao: vi.fn(), atualizarAbastecimentoAcao: vi.fn() }))

const acoes = (o: Partial<AcoesAbastecimento> = {}): AcoesAbastecimento => ({
  registrar: vi.fn(async () => ({ ok: true as const })),
  atualizar: vi.fn(async () => ({ ok: true as const })),
  ...o,
})

describe('FormAbastecimento', () => {
  it('começa com a data de hoje e o tanque cheio marcado', () => {
    render(<FormAbastecimento veiculoId="v1" eletrico={false} hoje="2026-12-04" acoes={acoes()} />)
    expect((screen.getByLabelText('Data') as HTMLInputElement).value).toBe('2026-12-04')
    expect((screen.getByLabelText(/Encheu o tanque/) as HTMLInputElement).checked).toBe(true)
    expect(screen.getByLabelText('Litros')).toBeTruthy()
  })

  it('no elétrico pede kWh e fala em carga completa', () => {
    render(<FormAbastecimento veiculoId="v1" eletrico hoje="2026-12-04" acoes={acoes()} />)
    expect(screen.getByLabelText('kWh')).toBeTruthy()
    expect(screen.getByLabelText(/Carregou até 100%/)).toBeTruthy()
  })

  it('envia o que foi digitado, limpa litros e km e avisa que salvou', async () => {
    const a = acoes()
    const aoSalvar = vi.fn()
    render(<FormAbastecimento veiculoId="v1" eletrico={false} hoje="2026-12-04" acoes={a} aoSalvar={aoSalvar} />)
    fireEvent.change(screen.getByLabelText('Litros'), { target: { value: '38,5' } })
    fireEvent.change(screen.getByLabelText('Km do painel'), { target: { value: '45.800' } })
    fireEvent.click(screen.getByLabelText(/Encheu o tanque/))
    fireEvent.click(screen.getByRole('button', { name: 'Registrar abastecimento' }))
    await waitFor(() => expect(a.registrar).toHaveBeenCalledWith({ veiculoId: 'v1', data: '2026-12-04', quantidade: '38,5', km: '45.800', tanqueCheio: false }))
    await waitFor(() => expect((screen.getByLabelText('Litros') as HTMLInputElement).value).toBe(''))
    expect(aoSalvar).toHaveBeenCalled()
  })

  it('mostra o erro do servidor e mantém o que foi digitado', async () => {
    const a = acoes({ registrar: vi.fn(async () => ({ ok: false as const, erro: 'O km não pode ser menor que 45.400.' })) })
    render(<FormAbastecimento veiculoId="v1" eletrico={false} hoje="2026-12-04" acoes={a} />)
    fireEvent.change(screen.getByLabelText('Km do painel'), { target: { value: '100' } })
    fireEvent.click(screen.getByRole('button', { name: 'Registrar abastecimento' }))
    expect((await screen.findByRole('alert')).textContent).toContain('45.400')
    expect((screen.getByLabelText('Km do painel') as HTMLInputElement).value).toBe('100')
  })

  it('editar: vem preenchido e atualiza o registro', async () => {
    const a = acoes()
    render(<FormAbastecimento veiculoId="v1" eletrico={false} hoje="2026-12-04" abastecimento={{ id: 'a1', data: '2026-11-10', quantidade: 38.5, km: 45400, tanqueCheio: false }} acoes={a} />)
    expect((screen.getByLabelText('Litros') as HTMLInputElement).value).toBe('38,5')
    expect((screen.getByLabelText('Km do painel') as HTMLInputElement).value).toBe('45400')
    expect((screen.getByLabelText(/Encheu o tanque/) as HTMLInputElement).checked).toBe(false)
    fireEvent.click(screen.getByRole('button', { name: 'Salvar alterações' }))
    await waitFor(() => expect(a.atualizar).toHaveBeenCalledWith({ veiculoId: 'v1', id: 'a1', data: '2026-11-10', quantidade: '38,5', km: '45400', tanqueCheio: false }))
    expect(a.registrar).not.toHaveBeenCalled()
  })
})
