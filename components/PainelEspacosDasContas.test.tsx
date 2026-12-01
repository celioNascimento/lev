import { render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { PainelEspacosDasContas } from './PainelEspacosDasContas'

vi.mock('next/navigation', () => ({ useRouter: () => ({ refresh: () => {} }) }))
vi.mock('@/app/contas/acoes', () => ({ previaMoverContaAcao: vi.fn(), moverContaAcao: vi.fn(), previaMoverInvestimentoAcao: vi.fn(), moverInvestimentoAcao: vi.fn() }))

describe('PainelEspacosDasContas', () => {
  it('lista as contas quando há mais de um espaço', () => {
    render(<PainelEspacosDasContas contas={[{ id: 'c1', nome: 'Nubank', rotulo: 'Conta', espaco: 'familia' }]} />)
    expect(screen.getByRole('heading', { name: 'Espaço de cada conta' })).toBeTruthy()
    expect(screen.getByText('Nubank')).toBeTruthy()
  })
  it('lista os investimentos numa seção própria', () => {
    render(<PainelEspacosDasContas contas={[]} investimentos={[{ id: 'i1', nome: 'CDB Nu Financeira', rotulo: 'CDB', espaco: 'meu' }]} />)
    expect(screen.getByRole('heading', { name: 'Investimentos' })).toBeTruthy()
    expect(screen.getByText('CDB Nu Financeira')).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Mover para Família' })).toBeTruthy()
  })
  it('sem espaço pessoal, explica em vez de mostrar botões', () => {
    render(<PainelEspacosDasContas temEspacos={false} />)
    expect(screen.queryByRole('button', { name: /^Mover para/ })).toBeNull()
    expect(screen.getByText(/ainda não tem um espaço pessoal/)).toBeTruthy()
    expect(screen.queryByRole('heading', { name: 'Investimentos' })).toBeNull()
  })
})
