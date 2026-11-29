import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'

const refresh = vi.fn()
vi.mock('next/navigation', () => ({ useRouter: () => ({ refresh }) }))
vi.mock('@/app/contas/acoes', () => ({ escolherMesFaturaAcao: vi.fn() }))

import type { PagamentoFatura } from '@/lib/financas/caixa'
import { PagamentosFatura } from './PagamentosFatura'

const pago: PagamentoFatura = { id: 'p1', dia: '2026-10-31', valor: 2587.67, mesPago: '2026-10', mesFatura: '2026-11', mesSugerido: '2026-11', confirmado: false, cartaoId: null }

describe('PagamentosFatura', () => {
  it('não aparece sem pagamentos', () => {
    const { container } = render(<PagamentosFatura pagamentos={[]} />)
    expect(container.textContent).toBe('')
  })
  it('pergunta de que mês é a conta e grava a escolha', async () => {
    refresh.mockClear()
    const acao = vi.fn(async () => ({ ok: true as const }))
    render(<PagamentosFatura pagamentos={[pago]} acao={acao} />)
    expect(screen.getByText('Conta paga em outubro ou novembro?')).toBeTruthy()
    expect(screen.getByRole('button', { name: 'novembro' }).getAttribute('aria-pressed')).toBe('true')
    await userEvent.click(screen.getByRole('button', { name: 'outubro' }))
    expect(acao).toHaveBeenCalledWith({ transacaoId: 'p1', mes: '2026-10' })
    expect(refresh).toHaveBeenCalled()
  })
  it('depois de escolhido, mostra o mês e deixa mudar', async () => {
    const acao = vi.fn(async () => ({ ok: true as const }))
    render(<PagamentosFatura pagamentos={[{ ...pago, confirmado: true }]} acao={acao} />)
    expect(screen.getByText(/Conta de novembro/)).toBeTruthy()
    await userEvent.click(screen.getByRole('button', { name: 'Mudar para outubro' }))
    expect(acao).toHaveBeenCalledWith({ transacaoId: 'p1', mes: '2026-10' })
  })
  it('mostra o erro', async () => {
    render(<PagamentosFatura pagamentos={[pago]} acao={async () => ({ ok: false, erro: 'Sem acesso.' })} />)
    await userEvent.click(screen.getByRole('button', { name: 'outubro' }))
    expect((await screen.findByRole('alert')).textContent).toBe('Sem acesso.')
  })
  it('com mais de um cartão, pergunta qual cartão antes do mês e grava os dois', async () => {
    const acao = vi.fn(async () => ({ ok: true as const }))
    const cartoes = [{ id: 'k1', nome: 'Nubank' }, { id: 'k2', nome: 'Inter' }]
    render(<PagamentosFatura pagamentos={[pago]} acao={acao} cartoes={cartoes} />)
    expect(screen.getByText('De qual cartão?')).toBeTruthy()
    expect((screen.getByRole('button', { name: 'outubro' }) as HTMLButtonElement).disabled).toBe(true)
    await userEvent.click(screen.getByRole('button', { name: 'Inter' }))
    await userEvent.click(screen.getByRole('button', { name: 'outubro' }))
    expect(acao).toHaveBeenCalledWith({ transacaoId: 'p1', mes: '2026-10', cartaoId: 'k2' })
  })
  it('com um cartão só, não pergunta qual', () => {
    render(<PagamentosFatura pagamentos={[pago]} cartoes={[{ id: 'k1', nome: 'Nubank' }]} />)
    expect(screen.queryByText('De qual cartão?')).toBeNull()
  })
})
