import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { FormFatura } from './FormFatura'

vi.mock('next/navigation', () => ({ useRouter: () => ({ refresh: () => {} }) }))
vi.mock('@/app/contas/acoes', () => ({ salvarConfigCartaoAcao: vi.fn() }))

describe('FormFatura', () => {
  it('mostra o que está salvo e envia o que a pessoa escolher, inclusive como contar', async () => {
    const acao = vi.fn(async () => ({ ok: true as const }))
    render(<FormFatura atual={{ fechamento: null, vencimento: 7, contar: 'compra' }} acao={acao} />)
    expect((screen.getByLabelText('A fatura fecha') as HTMLSelectElement).value).toBe('ultimo')
    expect((screen.getByRole('radio', { name: /No mês da compra/ }) as HTMLInputElement).checked).toBe(true)
    const venc = screen.getByLabelText('A fatura vence no dia') as HTMLInputElement
    expect(venc.value).toBe('7')
    await userEvent.clear(venc)
    await userEvent.type(venc, '10')
    await userEvent.selectOptions(screen.getByLabelText('A fatura fecha'), '25')
    await userEvent.click(screen.getByRole('radio', { name: /No mês do pagamento/ }))
    await userEvent.click(screen.getByRole('button', { name: 'Salvar' }))
    expect(acao).toHaveBeenCalledWith({ fechamento: '25', vencimento: '10', contar: 'vencimento' })
    expect(await screen.findByText('Salvo.')).toBeTruthy()
  })
  it('mostra o erro devolvido pelo servidor', async () => {
    const acao = vi.fn(async () => ({ ok: false as const, erro: 'Informe um dia de 1 a 31.' }))
    render(<FormFatura atual={{ fechamento: 25, vencimento: 7, contar: 'vencimento' }} acao={acao} />)
    expect((screen.getByRole('radio', { name: /No mês do pagamento/ }) as HTMLInputElement).checked).toBe(true)
    await userEvent.click(screen.getByRole('button', { name: 'Salvar' }))
    expect((await screen.findByRole('alert')).textContent).toMatch(/1 a 31/)
  })
})
