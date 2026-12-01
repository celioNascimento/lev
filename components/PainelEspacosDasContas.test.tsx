import { render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { PainelEspacosDasContas } from './PainelEspacosDasContas'

vi.mock('next/navigation', () => ({ useRouter: () => ({ refresh: () => {} }) }))
vi.mock('@/app/contas/acoes', () => ({ previaMoverContaAcao: vi.fn(), moverContaAcao: vi.fn() }))

describe('PainelEspacosDasContas', () => {
  it('lista as contas quando há mais de um espaço', () => {
    render(<PainelEspacosDasContas contas={[{ id: 'c1', nome: 'Nubank', rotulo: 'Conta', espaco: 'familia' }]} />)
    expect(screen.getByRole('heading', { name: 'Espaço de cada conta' })).toBeTruthy()
    expect(screen.getByText('Nubank')).toBeTruthy()
  })
  it('sem espaço pessoal, explica em vez de mostrar botões', () => {
    render(<PainelEspacosDasContas temEspacos={false} />)
    expect(screen.queryByRole('button', { name: /^Mover para/ })).toBeNull()
    expect(screen.getByText(/ainda não tem um espaço pessoal/)).toBeTruthy()
  })
})
