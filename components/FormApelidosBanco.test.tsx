import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { FormApelidosBanco } from './FormApelidosBanco'

vi.mock('next/navigation', () => ({ useRouter: () => ({ refresh: () => {} }) }))
vi.mock('@/app/contas/acoes', () => ({ salvarApelidoBancoAcao: vi.fn() }))

const bancos = [
  { original: 'Nu Pagamentos S.A. - Instituição de Pagamento (Conta Pré-paga)', apelido: null, rotulo: 'Conta final 8086' },
  { original: 'platinum', apelido: 'Nubank roxinho', rotulo: 'Cartão de crédito' },
]

describe('FormApelidosBanco', () => {
  it('mostra o nome do banco e o apelido atual de cada conta', () => {
    render(<FormApelidosBanco bancos={bancos} acao={vi.fn()} />)
    expect(screen.getByText(/Nome no banco: Nu Pagamentos/)).toBeTruthy()
    expect((screen.getByLabelText(/Cartão de crédito/) as HTMLInputElement).value).toBe('Nubank roxinho')
    expect((screen.getByLabelText(/Conta final 8086/) as HTMLInputElement).value).toBe('')
  })
  it('envia o nome curto da conta escolhida', async () => {
    const acao = vi.fn(async () => ({ ok: true as const }))
    render(<FormApelidosBanco bancos={bancos} acao={acao} />)
    await userEvent.type(screen.getByLabelText(/Conta final 8086/), 'Nubank')
    await userEvent.click(screen.getAllByRole('button', { name: 'Salvar nome' })[0])
    expect(acao).toHaveBeenCalledWith({ original: bancos[0].original, apelido: 'Nubank' })
    expect(await screen.findByText('Salvo.')).toBeTruthy()
  })
  it('mostra o erro do servidor', async () => {
    const acao = vi.fn(async () => ({ ok: false as const, erro: 'O nome do banco pode ter até 30 letras.' }))
    render(<FormApelidosBanco bancos={bancos} acao={acao} />)
    await userEvent.click(screen.getAllByRole('button', { name: 'Salvar nome' })[1])
    expect((await screen.findByRole('alert')).textContent).toMatch(/30 letras/)
  })
  it('sem contas conectadas, explica', () => {
    render(<FormApelidosBanco bancos={[]} acao={vi.fn()} />)
    expect(screen.getByText(/Nenhuma conta conectada/)).toBeTruthy()
  })
})
