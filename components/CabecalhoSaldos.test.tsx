import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { CabecalhoSaldos } from './CabecalhoSaldos'
import type { SaldosDoMes } from '@/lib/financas/saldos'
import type { SerieSaldo } from '@/lib/financas/serie-saldo'

const mes = { atual: '2026-12', hoje: '2026-12', rota: '/contas' }
const saldos = { inicial: 500, atual: 800, previsto: 650, noFimDoMes: false } as SaldosDoMes
const serie: SerieSaldo = { diasNoMes: 31, reais: [{ dia: 0, saldo: 500 }, { dia: 3, saldo: 800 }], previstos: [{ dia: 3, saldo: 800 }, { dia: 31, saldo: 650 }] }

describe('CabecalhoSaldos', () => {
  it('mostra o gráfico e os números só das contas', () => {
    render(<CabecalhoSaldos rotulo="Saldos das contas" mes={mes} saldos={saldos} serie={serie} />)
    expect(screen.getByRole('img', { name: /Saldo das contas em dezembro de 2026/ })).toBeTruthy()
    expect(screen.getByText(/500,00/)).toBeTruthy()
    expect(screen.getByText(/800,00/)).toBeTruthy()
  })
  it('não tem o botão de incluir investimentos nem o aviso sobre eles', () => {
    render(<CabecalhoSaldos rotulo="Saldos das contas" mes={mes} saldos={saldos} serie={serie} />)
    expect(screen.queryByRole('group', { name: 'O que entra no saldo' })).toBeNull()
    expect(screen.queryByRole('button', { name: 'Só contas' })).toBeNull()
    expect(screen.queryByText(/Com investimentos/)).toBeNull()
    expect(screen.queryByText(/histórico dos investimentos/)).toBeNull()
  })
  it('a barra mostra só o mês; os números e o gráfico ficam num card logo abaixo', () => {
    render(<CabecalhoSaldos rotulo="Saldos das contas" mes={mes} saldos={saldos} serie={serie} />)
    expect(screen.getByRole('heading', { level: 1 }).textContent).toContain('Dezembro')
    expect(screen.getByRole('banner').contains(screen.getByText(/500,00/))).toBe(false)
    expect(screen.getByRole('banner').contains(screen.getByRole('button', { name: 'Menu' }))).toBe(true)
  })
})
