import { render, screen, fireEvent, within } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { CabecalhoSaldos } from './CabecalhoSaldos'
import type { SaldosDoMes } from '@/lib/financas/saldos'
import type { SerieSaldo } from '@/lib/financas/serie-saldo'

const mes = { atual: '2026-12', hoje: '2026-12', rota: '/contas' }
const contas = { saldos: { inicial: 500, atual: 800, previsto: 650, noFimDoMes: false } as SaldosDoMes, serie: { diasNoMes: 31, reais: [{ dia: 0, saldo: 500 }, { dia: 3, saldo: 800 }], previstos: [{ dia: 3, saldo: 800 }, { dia: 31, saldo: 650 }] } as SerieSaldo }
const com = { saldos: { inicial: 10500, atual: 10900, previsto: 10750, noFimDoMes: false } as SaldosDoMes, serie: { diasNoMes: 31, reais: [{ dia: 0, saldo: 10500 }, { dia: 3, saldo: 10900 }], previstos: [{ dia: 3, saldo: 10900 }, { dia: 31, saldo: 10750 }] } as SerieSaldo }

describe('CabecalhoSaldos', () => {
  it('com histórico, abre com investimentos: números e gráfico somados', () => {
    render(<CabecalhoSaldos rotulo="Saldos das contas" mes={mes} soContas={contas} comInvestimentos={com} />)
    expect(screen.getByRole('button', { name: 'Com investimentos' }).getAttribute('aria-pressed')).toBe('true')
    expect(screen.getByRole('button', { name: 'Só contas' }).getAttribute('aria-pressed')).toBe('false')
    expect(screen.getByText(/10\.500,00/)).toBeTruthy()
    expect(screen.getByRole('img', { name: /Saldo das contas e investimentos em dezembro/ })).toBeTruthy()
  })

  it('"Só contas" troca os números e o gráfico, e dá para voltar', () => {
    render(<CabecalhoSaldos rotulo="Saldos das contas" mes={mes} soContas={contas} comInvestimentos={com} />)
    fireEvent.click(screen.getByRole('button', { name: 'Só contas' }))
    expect(screen.getByRole('button', { name: 'Só contas' }).getAttribute('aria-pressed')).toBe('true')
    const numeros = within(screen.getByLabelText('Saldos das contas'))
    expect(numeros.getByText(/500,00/)).toBeTruthy()
    expect(screen.queryByText(/10\.500,00/)).toBeNull()
    expect(screen.getByRole('img', { name: /^Saldo das contas em dezembro/ })).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: 'Com investimentos' }))
    expect(screen.getByText(/10\.500,00/)).toBeTruthy()
  })

  it('sem histórico dos investimentos: só contas, botão desligado e o aviso de quando o histórico começa', () => {
    render(<CabecalhoSaldos rotulo="Saldos das contas" mes={mes} soContas={contas} comInvestimentos={null} historicoDesde="2026-11-28" />)
    const botao = screen.getByRole('button', { name: 'Com investimentos' }) as HTMLButtonElement
    expect(botao.disabled).toBe(true)
    expect(screen.getByRole('button', { name: 'Só contas' }).getAttribute('aria-pressed')).toBe('true')
    expect(screen.getByText('Com investimentos a partir de dezembro')).toBeTruthy()
    fireEvent.click(botao)
    expect(screen.getByText(/500,00/)).toBeTruthy()
  })

  it('o aviso cita o ano quando o primeiro mês com histórico é de outro ano', () => {
    render(<CabecalhoSaldos rotulo="Saldos das contas" mes={mes} soContas={contas} comInvestimentos={null} historicoDesde="2026-12-15" />)
    expect(screen.getByText('Com investimentos a partir de janeiro de 2027')).toBeTruthy()
  })

  it('sem nenhum retrato ainda, avisa sem data', () => {
    render(<CabecalhoSaldos rotulo="Saldos das contas" mes={mes} soContas={contas} comInvestimentos={null} historicoDesde={null} />)
    expect(screen.getByText('Sem histórico dos investimentos ainda')).toBeTruthy()
  })

  it('mês que já acabou mostra "Saldo no fim" nas duas versões', () => {
    const fim = (s: typeof contas) => ({ ...s, saldos: { ...s.saldos, previsto: null, noFimDoMes: true } })
    render(<CabecalhoSaldos rotulo="Saldos das contas" mes={{ ...mes, atual: '2026-11' }} soContas={fim(contas)} comInvestimentos={fim(com)} />)
    expect(screen.getByText('Saldo no fim')).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: 'Só contas' }))
    expect(screen.getByText('Saldo no fim')).toBeTruthy()
  })
})
