import { render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { PainelMes } from './PainelMes'
import { montarPainel } from '@/lib/financas/painel'
import type { TransacaoBruta } from '@/lib/financas/tipos'

vi.mock('next/navigation', () => ({ useRouter: () => ({ refresh: () => {} }) }))
vi.mock('@/app/contas/acoes', () => ({ corrigirCategoriaAcao: vi.fn(), contarSemelhantesAcao: vi.fn() }))

const tx = (o: Partial<TransacaoBruta>): TransacaoBruta => ({
  id: Math.random().toString(), descricao: 'X', valor: -10, tipo: 'DEBIT',
  data: '2026-11-05T15:00:00Z', categoria: 'Groceries', contaTipo: 'BANK', ...o,
})
const cartao = { nome: 'Cartão', faturaAtual: 3405.96, limite: 8450, limiteDisponivel: 3194.04, fechamento: null, vencimento: null }

describe('PainelMes', () => {
  it('mostra a sobra no topo, as categorias e um atalho para o cartão', () => {
    const painel = montarPainel([tx({ valor: 1000, tipo: 'CREDIT', categoria: 'Transfers' }), tx({ valor: -250 })], '2026-11')
    render(<PainelMes painel={painel} cartoes={[cartao]} mes="2026-11" mesAtual="2026-11" />)
    expect(screen.getByText('Sobrou no mês')).toBeTruthy()
    expect(screen.getByText(/750,00/)).toBeTruthy()
    expect(screen.getByText('Mercado')).toBeTruthy()
    expect(screen.getByText(/3\.405,96/)).toBeTruthy()
    expect(screen.getByRole('link', { name: /Ver compras/ }).getAttribute('href')).toBe('/contas/cartao?mes=2026-11')
  })
  it('dá para avançar até 12 meses à frente, e não além', () => {
    const painel = montarPainel([], '2026-11')
    const { rerender } = render(<PainelMes painel={painel} cartoes={[]} mes="2026-11" mesAtual="2026-11" />)
    expect(screen.getByRole('link', { name: 'Próximo mês' }).getAttribute('href')).toBe('/contas?mes=2026-12&visao=compra')
    rerender(<PainelMes painel={painel} cartoes={[]} mes="2027-11" mesAtual="2026-11" />)
    expect(screen.queryByRole('link', { name: 'Próximo mês' })).toBeNull()
  })
  it('pelo caixa: explica a regra, troca o rótulo e mantém a visão ao navegar', () => {
    const painel = montarPainel([tx({ valor: -80 })], '2026-11')
    render(<PainelMes painel={painel} cartoes={[]} mes="2026-11" mesAtual="2026-11" visao="caixa" configFatura={{ fechamento: null, vencimento: 7 }} />)
    expect(screen.getByText('Saiu da conta')).toBeTruthy()
    expect(screen.getByText(/A fatura fecha no último dia do mês e vence no dia 7/)).toBeTruthy()
    expect(screen.getByRole('link', { name: 'Mês anterior' }).getAttribute('href')).toBe('/contas?mes=2026-10&visao=caixa')
    expect(screen.getByRole('link', { name: 'Pelo caixa' }).getAttribute('aria-current')).toBe('true')
    expect(screen.getByRole('link', { name: 'Por compra' }).getAttribute('href')).toBe('/contas?mes=2026-11&visao=compra')
  })
  it('por compra é o padrão e não mostra a explicação do caixa', () => {
    render(<PainelMes painel={montarPainel([], '2026-11')} cartoes={[]} mes="2026-11" mesAtual="2026-11" />)
    expect(screen.getByText('Gastou')).toBeTruthy()
    expect(screen.queryByText(/Pelo caixa:/)).toBeNull()
  })
  it('mostra o próximo vencimento no card da fatura', () => {
    render(<PainelMes painel={montarPainel([], '2026-11')} cartoes={[cartao]} mes="2026-11" mesAtual="2026-11" proximoVencimento="2026-12-07" />)
    expect(screen.getByRole('link', { name: /Vence 07\/12/ })).toBeTruthy()
  })
  it('avisa quando faltou dinheiro', () => {
    const painel = montarPainel([tx({ valor: -80, categoria: 'Pharmacy' })], '2026-11')
    render(<PainelMes painel={painel} cartoes={[]} mes="2026-11" mesAtual="2026-11" />)
    expect(screen.getByText('Faltou no mês')).toBeTruthy()
  })
  it('lista o que precisa de revisão', () => {
    const painel = montarPainel([tx({ valor: -30, categoria: null, descricao: 'MISTERIO LTDA' })], '2026-11')
    render(<PainelMes painel={painel} cartoes={[]} mes="2026-11" mesAtual="2026-11" />)
    expect(screen.getByText('MISTERIO LTDA')).toBeTruthy()
  })
  it('só compara com o mês passado quando a categoria já existia', () => {
    const dados = [
      tx({ valor: -100 }),
      tx({ valor: -60, data: '2026-10-05T15:00:00Z' }),
      tx({ valor: -80, categoria: 'Pharmacy' }),
    ]
    render(<PainelMes painel={montarPainel(dados, '2026-11')} cartoes={[]} mes="2026-11" mesAtual="2026-11" />)
    expect(screen.getAllByText(/mês passado/)).toHaveLength(1)
  })
})
