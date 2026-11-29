import { render, screen, within } from '@testing-library/react'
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
  it('lista cada conta com a inicial, o saldo e o total, sem precisar tocar', () => {
    render(<VisaoGeral contas={contas} cartoes={[cartao]} caixa={caixa} mes="2026-11" hoje="2026-11-28" />)
    const card = within(screen.getByRole('region', { name: 'Contas' }))
    expect(card.getByText(/Conta Nubank/)).toBeTruthy()
    expect(card.getByText('N')).toBeTruthy() // "Conta" é genérico: a inicial é a do banco
    expect(card.getByText('P')).toBeTruthy()
    expect(card.getByText(/final 1234/)).toBeTruthy()
    expect(card.getByText('Total').nextElementSibling?.textContent).toMatch(/1\.480,50/)
    expect(card.getByText(/atualizado hoje às/)).toBeTruthy()
    expect(card.getByRole('button', { name: 'Renomear Poupança' })).toBeTruthy()
    expect(card.getAllByRole('link', { name: /Ver extrato/ })[0].getAttribute('href')).toBe('/contas/extrato?conta=c1&mes=2026-11')
  })
  it('mostra os quatro blocos: contas, cartões de crédito, receitas e despesas', () => {
    render(<VisaoGeral contas={contas} cartoes={[cartao]} caixa={caixa} mes="2026-11" hoje="2026-11-28" />)
    expect(screen.getByRole('link', { name: /Cartões de crédito/ }).getAttribute('href')).toBe('/contas/cartao')
    expect(screen.getByRole('link', { name: /Contas$/ }).getAttribute('href')).toBe('#contas')
    expect(screen.getByText('Receitas').previousElementSibling?.textContent).toMatch(/10\.450,35/)
    expect(screen.getByText('Despesas').previousElementSibling?.textContent).toMatch(/3\.000,00/)
    expect(screen.getByText('Cartões de crédito').previousElementSibling?.textContent).toMatch(/2\.587,67/)
    expect(screen.queryByText('Visão geral', { selector: 'h2' })).toBeNull()
    expect(screen.queryByText(/Ver por conta|Paga neste mês/)).toBeNull()
  })
  it('sem cartão, não mostra o bloco de cartões', () => {
    render(<VisaoGeral contas={contas} cartoes={[]} caixa={caixa} mes="2026-11" hoje="2026-11-28" />)
    expect(screen.queryByText('Cartões de crédito')).toBeNull()
    expect(screen.getByText('Receitas')).toBeTruthy()
  })
  it('não aparece sem contas nem cartões', () => {
    const { container } = render(<VisaoGeral contas={[]} cartoes={[]} caixa={caixa} mes="2026-11" hoje="2026-11-28" />)
    expect(container.firstChild).toBeNull()
  })
})
