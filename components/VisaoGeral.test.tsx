import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { VisaoGeral } from './VisaoGeral'

vi.mock('next/navigation', () => ({ useRouter: () => ({ refresh: vi.fn() }) }))
vi.mock('@/app/contas/acoes', () => ({ salvarApelidoBancoAcao: vi.fn() }))

const contas = [
  { id: 'c1', nome: 'Conta Nubank', finalNumero: '1234', saldo: 1500.5, atualizadaEm: '2026-11-28T12:03:00Z' },
  { id: 'c2', nome: 'Poupança', finalNumero: null, saldo: -20, atualizadaEm: '2026-11-27T12:00:00Z' },
]
const caixa = { mes: '2026-11', entrou: 10450.35, saiu: 3000, fatura: 2587.67, faturaPaga: true, faturaAberta: false, sobrou: 4862.68, pagamentos: [] }
const cartao = { nome: 'Cartão', faturaAtual: 3405.96, limite: 8450, limiteDisponivel: 3194.04, fechamento: null, vencimento: null }

describe('VisaoGeral', () => {
  it('mostra saldo, fatura, o que entrou e o que saiu em blocos', () => {
    render(<VisaoGeral contas={contas} cartoes={[cartao]} caixa={caixa} mes="2026-11" hoje="2026-11-28" />)
    expect(screen.getByText(/1\.480,50/)).toBeTruthy()
    expect(screen.getByText(/2\.587,67/)).toBeTruthy()
    expect(screen.queryByText(/Paga neste mês/)).toBeNull()
    expect(screen.queryByText('Visão geral', { selector: 'h2' })).toBeNull()
    expect(screen.queryByText(/Ver por conta/)).toBeNull()
    expect(screen.getByText(/10\.450,35/)).toBeTruthy()
    expect(screen.getByText('Saiu da conta')).toBeTruthy()
    expect(screen.getByRole('link', { name: /Fatura do cartão/ }).getAttribute('href')).toBe('/contas/cartao')
  })
  it('abre a lista por conta ao tocar e diz quando foi atualizado', () => {
    render(<VisaoGeral contas={contas} cartoes={[]} caixa={caixa} mes="2026-11" hoje="2026-11-28" />)
    expect(screen.queryByText('Poupança')).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: /Saldo nas contas/ }))
    expect(screen.getByText('Poupança')).toBeTruthy()
    expect(screen.getByText(/final 1234/)).toBeTruthy()
    expect(screen.getByText(/atualizado hoje às/)).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Renomear Poupança' })).toBeTruthy()
    expect(screen.getAllByRole('link', { name: /Ver extrato/ })[0].getAttribute('href')).toBe('/contas/extrato?conta=c1&mes=2026-11')
  })
  it('não aparece sem contas nem cartões', () => {
    const { container } = render(<VisaoGeral contas={[]} cartoes={[]} caixa={caixa} mes="2026-11" hoje="2026-11-28" />)
    expect(container.firstChild).toBeNull()
  })
})
