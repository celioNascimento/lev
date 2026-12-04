import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { LinhaAbastecimento } from './LinhaAbastecimento'

vi.mock('next/navigation', () => ({ useRouter: () => ({ refresh: vi.fn(), push: vi.fn() }) }))
vi.mock('@/app/veiculos/acoes', () => ({ apagarAbastecimentoAcao: vi.fn(), registrarAbastecimentoAcao: vi.fn(), atualizarAbastecimentoAcao: vi.fn() }))

const a = { id: 'a1', data: '2026-11-10', quantidade: 38.5, km: 45400, tanqueCheio: true }
const lista = (ui: React.ReactNode) => render(<ul>{ui}</ul>)

describe('LinhaAbastecimento', () => {
  it('mostra data, quantidade, tipo e km em português', () => {
    lista(<LinhaAbastecimento veiculoId="v1" abastecimento={a} eletrico={false} hoje="2026-12-04" />)
    expect(screen.getByText('10/11/2026')).toBeTruthy()
    expect(screen.getByText('38,5 L · tanque cheio')).toBeTruthy()
    expect(screen.getByText('45.400 km')).toBeTruthy()
  })

  it('parcial e elétrico têm texto próprio', () => {
    lista(<LinhaAbastecimento veiculoId="v1" abastecimento={{ ...a, tanqueCheio: false }} eletrico hoje="2026-12-04" />)
    expect(screen.getByText('38,5 kWh · carga parcial')).toBeTruthy()
  })

  it('apagar pede confirmação antes de chamar a ação', async () => {
    const apagar = vi.fn(async () => ({ ok: true as const }))
    lista(<LinhaAbastecimento veiculoId="v1" abastecimento={a} eletrico={false} hoje="2026-12-04" apagar={apagar} />)
    fireEvent.click(screen.getByRole('button', { name: 'Apagar' }))
    expect(apagar).not.toHaveBeenCalled()
    fireEvent.click(screen.getByRole('button', { name: 'Sim, apagar' }))
    await waitFor(() => expect(apagar).toHaveBeenCalledWith({ veiculoId: 'v1', id: 'a1' }))
  })

  it('"Não, manter" desiste de apagar', () => {
    const apagar = vi.fn(async () => ({ ok: true as const }))
    lista(<LinhaAbastecimento veiculoId="v1" abastecimento={a} eletrico={false} hoje="2026-12-04" apagar={apagar} />)
    fireEvent.click(screen.getByRole('button', { name: 'Apagar' }))
    fireEvent.click(screen.getByRole('button', { name: 'Não, manter' }))
    expect(screen.getByRole('button', { name: 'Apagar' })).toBeTruthy()
    expect(apagar).not.toHaveBeenCalled()
  })

  it('Editar abre o formulário preenchido e Cancelar volta à linha', () => {
    lista(<LinhaAbastecimento veiculoId="v1" abastecimento={a} eletrico={false} hoje="2026-12-04" />)
    fireEvent.click(screen.getByRole('button', { name: 'Editar' }))
    expect((screen.getByLabelText('Litros') as HTMLInputElement).value).toBe('38,5')
    fireEvent.click(screen.getByRole('button', { name: 'Cancelar' }))
    expect(screen.getByText('10/11/2026')).toBeTruthy()
  })

  it('mostra o erro quando apagar falha', async () => {
    const apagar = vi.fn(async () => ({ ok: false as const, erro: 'Registro não encontrado.' }))
    lista(<LinhaAbastecimento veiculoId="v1" abastecimento={a} eletrico={false} hoje="2026-12-04" apagar={apagar} />)
    fireEvent.click(screen.getByRole('button', { name: 'Apagar' }))
    fireEvent.click(screen.getByRole('button', { name: 'Sim, apagar' }))
    expect((await screen.findByRole('alert')).textContent).toContain('Registro não encontrado')
  })
})
