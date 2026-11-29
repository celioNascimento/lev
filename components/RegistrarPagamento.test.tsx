import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'

const refresh = vi.fn()
vi.mock('next/navigation', () => ({ useRouter: () => ({ refresh }) }))
vi.mock('@/app/contas/acoes', () => ({ marcarFaturaPagaAcao: vi.fn(), desmarcarFaturaPagaAcao: vi.fn() }))

import { RegistrarPagamento } from './RegistrarPagamento'

const acoes = () => ({ marcar: vi.fn(async () => ({ ok: true as const })), desmarcar: vi.fn(async () => ({ ok: true as const })) })

describe('RegistrarPagamento', () => {
  it('abre o formulário com o dia de hoje e marca a fatura como paga', async () => {
    const a = acoes()
    render(<RegistrarPagamento contaId="c1" mes="2026-12" hoje="2026-12-05" pagaEm={null} acoes={a} />)
    expect(screen.queryByLabelText(/Dia em que a fatura foi paga/)).toBeNull()
    await userEvent.click(screen.getByRole('button', { name: 'Registrar pagamento' }))
    expect((screen.getByLabelText(/Dia em que a fatura foi paga/) as HTMLInputElement).value).toBe('2026-12-05')
    await userEvent.click(screen.getByRole('button', { name: 'Confirmar pagamento' }))
    expect(a.marcar).toHaveBeenCalledWith({ contaId: 'c1', mes: '2026-12', pagoEm: '2026-12-05' })
    expect(refresh).toHaveBeenCalled()
  })
  it('mostra o erro e deixa o formulário aberto', async () => {
    const a = { ...acoes(), marcar: vi.fn(async () => ({ ok: false as const, erro: 'Escolha o dia do pagamento.' })) }
    render(<RegistrarPagamento contaId="c1" mes="2026-12" hoje="2026-12-05" pagaEm={null} acoes={a} />)
    await userEvent.click(screen.getByRole('button', { name: 'Registrar pagamento' }))
    await userEvent.click(screen.getByRole('button', { name: 'Confirmar pagamento' }))
    expect(screen.getByRole('alert').textContent).toMatch(/Escolha o dia/)
    expect(screen.getByLabelText(/Dia em que a fatura foi paga/)).toBeTruthy()
  })
  it('já marcada à mão: mostra o dia e permite desfazer', async () => {
    const a = acoes()
    render(<RegistrarPagamento contaId="c1" mes="2026-12" hoje="2026-12-10" pagaEm="2026-12-05" pagaNoBanco acoes={a} />)
    expect(screen.getByText(/Paga em 05\/12/)).toBeTruthy()
    expect(screen.queryByRole('button', { name: 'Registrar pagamento' })).toBeNull()
    await userEvent.click(screen.getByRole('button', { name: 'Desfazer' }))
    expect(a.desmarcar).toHaveBeenCalledWith({ contaId: 'c1', mes: '2026-12' })
  })
  it('paga pela conta conectada: não oferece registrar', () => {
    const { container } = render(<RegistrarPagamento contaId="c1" mes="2026-12" hoje="2026-12-10" pagaEm={null} pagaNoBanco acoes={acoes()} />)
    expect(container.textContent).toBe('')
  })
})
