import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { FormContaManual } from './FormContaManual'

vi.mock('next/navigation', () => ({ useRouter: () => ({ refresh: vi.fn() }) }))
vi.mock('@/app/contas/acoes', () => ({ criarContaManualAcao: vi.fn(), apagarContaManualAcao: vi.fn() }))

describe('FormContaManual', () => {
  it('cria a conta e limpa os campos', async () => {
    const criar = vi.fn().mockResolvedValue({ ok: true })
    render(<FormContaManual contas={[]} criar={criar} />)
    fireEvent.change(screen.getByLabelText('Nome da conta'), { target: { value: 'Dinheiro' } })
    fireEvent.change(screen.getByLabelText(/Quanto você tem/), { target: { value: '150' } })
    fireEvent.click(screen.getByRole('button', { name: 'Criar conta' }))
    await waitFor(() => expect((screen.getByLabelText('Nome da conta') as HTMLInputElement).value).toBe(''))
    expect(criar).toHaveBeenCalledWith({ nome: 'Dinheiro', saldoInicial: '150' })
  })
  it('mostra o erro (ex.: nome repetido)', async () => {
    const criar = vi.fn().mockResolvedValue({ ok: false, erro: 'Você já tem uma conta manual com esse nome.' })
    render(<FormContaManual contas={[]} criar={criar} />)
    fireEvent.change(screen.getByLabelText('Nome da conta'), { target: { value: 'Dinheiro' } })
    fireEvent.click(screen.getByRole('button', { name: 'Criar conta' }))
    expect((await screen.findByRole('alert')).textContent).toMatch(/já tem/)
  })
  it('lista as contas com saldo e apaga pelo botão', async () => {
    const apagar = vi.fn().mockResolvedValue({ ok: true })
    render(<FormContaManual contas={[{ id: 'c1', nome: 'Dinheiro', saldo: 137.2 }]} apagar={apagar} />)
    expect(screen.getByText(/Saldo R\$\s?137,20/)).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: 'Apagar a conta Dinheiro' }))
    await waitFor(() => expect(apagar).toHaveBeenCalledWith('c1'))
  })
})
