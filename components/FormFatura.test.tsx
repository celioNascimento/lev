import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { FormFatura } from './FormFatura'

vi.mock('next/navigation', () => ({ useRouter: () => ({ refresh: () => {} }) }))
vi.mock('@/app/contas/acoes', () => ({ salvarConfigCartaoAcao: vi.fn(), salvarConfigCartaoContaAcao: vi.fn() }))

describe('FormFatura', () => {
  it('mostra o que está salvo e envia o que a pessoa escolher (o cartão sempre conta no mês do vencimento)', async () => {
    const acao = vi.fn(async () => ({ ok: true as const }))
    render(<FormFatura atual={{ fechamento: null, vencimento: 7, contar: 'compra' }} acao={acao} />)
    expect((screen.getByLabelText('A fatura fecha') as HTMLSelectElement).value).toBe('ultimo')
    expect(screen.queryByRole('radio')).toBeNull()
    expect(screen.getByText(/conta no mês em que a fatura vence/)).toBeTruthy()
    const venc = screen.getByLabelText('A fatura vence no dia') as HTMLInputElement
    expect(venc.value).toBe('7')
    await userEvent.clear(venc)
    await userEvent.type(venc, '10')
    await userEvent.selectOptions(screen.getByLabelText('A fatura fecha'), '25')
    await userEvent.click(screen.getByRole('button', { name: 'Salvar' }))
    expect(acao).toHaveBeenCalledWith({ fechamento: '25', vencimento: '10', contar: 'vencimento' })
    expect(await screen.findByText('Salvo.')).toBeTruthy()
  })
  it('mostra o erro devolvido pelo servidor', async () => {
    const acao = vi.fn(async () => ({ ok: false as const, erro: 'Informe um dia de 1 a 31.' }))
    render(<FormFatura atual={{ fechamento: 25, vencimento: 7, contar: 'vencimento' }} acao={acao} />)
    await userEvent.click(screen.getByRole('button', { name: 'Salvar' }))
    expect((await screen.findByRole('alert')).textContent).toMatch(/1 a 31/)
  })
  it('com um cartão, envia as datas junto com o cartão', async () => {
    const acoes = await import('@/app/contas/acoes')
    vi.mocked(acoes.salvarConfigCartaoContaAcao).mockResolvedValue({ ok: true })
    render(<FormFatura contaId="k1" atual={{ fechamento: null, vencimento: 7, contar: 'vencimento' }} />)
    await userEvent.selectOptions(screen.getByLabelText('A fatura fecha'), '1')
    await userEvent.click(screen.getByRole('button', { name: 'Salvar' }))
    expect(acoes.salvarConfigCartaoContaAcao).toHaveBeenCalledWith({ contaId: 'k1', fechamento: '1', vencimento: '7' })
  })
})
