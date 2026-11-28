import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { PainelMes } from './PainelMes'
import { montarPainel } from '@/lib/financas/painel'
import type { TransacaoBruta } from '@/lib/financas/tipos'

const tx = (o: Partial<TransacaoBruta>): TransacaoBruta => ({
  id: Math.random().toString(), descricao: 'X', valor: -10, tipo: 'DEBIT',
  data: '2026-11-05T15:00:00Z', categoria: 'Groceries', contaTipo: 'BANK', ...o,
})
const cartao = { nome: 'Cartão', faturaAtual: 3405.96, limite: 8450, limiteDisponivel: 3194.04 }

describe('PainelMes', () => {
  it('mostra sobra, categorias e a fatura do cartão', () => {
    const painel = montarPainel([tx({ valor: 1000, tipo: 'CREDIT', categoria: 'Transfers' }), tx({ valor: -250 })], '2026-11')
    render(<PainelMes painel={painel} cartoes={[cartao]} mes="2026-11" mesAtual="2026-11" />)
    expect(screen.getByText('Sobrou no mês')).toBeTruthy()
    expect(screen.getByText('Mercado')).toBeTruthy()
    expect(screen.getByText(/3\.405,96/)).toBeTruthy()
    expect(screen.getByText(/além da fatura/)).toBeTruthy()
  })
  it('mês atual não tem link "Próximo"; mês passado tem', () => {
    const painel = montarPainel([], '2026-11')
    const { rerender } = render(<PainelMes painel={painel} cartoes={[]} mes="2026-11" mesAtual="2026-11" />)
    expect(screen.queryByText(/Próximo/)).toBeNull()
    rerender(<PainelMes painel={painel} cartoes={[]} mes="2026-10" mesAtual="2026-11" />)
    expect(screen.getByText(/Próximo/).closest('a')?.getAttribute('href')).toBe('/contas?mes=2026-11')
  })
  it('avisa quando faltou dinheiro e quando não há gastos', () => {
    const painel = montarPainel([tx({ valor: -80, categoria: 'Pharmacy' })], '2026-11')
    render(<PainelMes painel={painel} cartoes={[]} mes="2026-11" mesAtual="2026-11" />)
    expect(screen.getByText('Faltou no mês')).toBeTruthy()
  })
})
