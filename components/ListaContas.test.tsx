import { render, screen } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { ListaContas } from './ListaContas'
import type { ContaCorrente } from '@/services/financas-repo'

vi.mock('next/navigation', () => ({ useRouter: () => ({ refresh: () => {} }) }))
vi.mock('@/app/contas/acoes', () => ({ salvarApelidoBancoAcao: vi.fn() }))

const conta = (id: string, nome: string, saldo: number): ContaCorrente => ({ id, nome, finalNumero: null, saldo, atualizadaEm: '2026-12-01T10:00:00Z' })
const contas = [conta('a', 'Nubank Célio', 100), conta('b', 'Nubank Giselle', 200), conta('c', 'Dinheiro', 50)]

beforeEach(() => localStorage.clear())

describe('ListaContas', () => {
  it('sem nada escondido, mostra todas e o total', () => {
    render(<ListaContas contas={contas} mes="2026-12" total={350} />)
    expect(screen.getAllByRole('link', { name: /Ver extrato de/ })).toHaveLength(3)
    expect(screen.getByText('Total')).toBeTruthy()
    expect(screen.queryByText(/escondida/)).toBeNull()
  })

  it('esconde só da lista: o total continua somando tudo e avisa quantas estão escondidas', () => {
    localStorage.setItem('lev-contas-ocultas', JSON.stringify(['b']))
    render(<ListaContas contas={contas} mes="2026-12" total={350} />)
    expect(screen.queryByRole('link', { name: 'Ver extrato de Nubank Giselle' })).toBeNull()
    expect(screen.getAllByRole('link', { name: /Ver extrato de/ })).toHaveLength(2)
    expect(screen.getByText(/350,00/)).toBeTruthy()
    expect(screen.getByText(/O total inclui 1 conta escondida/)).toBeTruthy()
    expect(screen.getByRole('link', { name: 'Mudar' }).getAttribute('href')).toBe('/contas/configuracoes/contas-que-aparecem')
  })

  it('com todas escondidas, explica onde escolher', () => {
    localStorage.setItem('lev-contas-ocultas', JSON.stringify(['a', 'b', 'c']))
    render(<ListaContas contas={contas} mes="2026-12" total={350} />)
    expect(screen.getByText(/Nenhuma conta aparece aqui/)).toBeTruthy()
    expect(screen.getByText(/3 contas escondidas/)).toBeTruthy()
  })

  it('conta nova (que não está na lista de escondidas) aparece sozinha', () => {
    localStorage.setItem('lev-contas-ocultas', JSON.stringify(['b']))
    render(<ListaContas contas={[...contas, conta('d', 'Outro banco', 10)]} mes="2026-12" total={360} />)
    expect(screen.getByRole('link', { name: 'Ver extrato de Outro banco' })).toBeTruthy()
  })
})
