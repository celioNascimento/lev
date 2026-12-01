import { render, screen, within } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { CartaoEmAndamento } from './CartaoEmAndamento'
import type { CartaoEmAndamento as Dados } from '@/lib/financas/cartao-andamento'

const compra = (i: number) => ({ id: `c${i}`, descricao: `COMPRA ${i}`, grupo: 'Mercado', valor: 10 + i, dia: '2026-12-02', parcela: null })
const dados = (n: number): Dados => ({ mes: '2027-01', fecha: '2026-12-30', vence: '2027-01-07', total: 123.45, quantidade: n, porDia: n ? [{ dia: '2026-12-02', subtotal: 0, compras: Array.from({ length: n }, (_, i) => compra(i)) }] : [] })

describe('CartaoEmAndamento', () => {
  it('mostra a fatura, o total e explica por que não está nos números do mês', () => {
    render(<CartaoEmAndamento dados={dados(2)} />)
    const s = within(screen.getByRole('region', { name: 'Cartão em andamento' }))
    expect(s.getByText(/123,45/)).toBeTruthy()
    expect(s.getByText(/Fatura de janeiro: fecha 30\/12 e vence 07\/01/)).toBeTruthy()
    expect(s.getByText(/ainda não estão nos números do mês/)).toBeTruthy()
    expect(s.getByText(/COMPRA 0/)).toBeTruthy()
    expect(s.queryByText(/Ver todas/)).toBeNull()
  })
  it('mostra as 10 primeiras e deixa o resto em "Ver todas"', () => {
    const { container } = render(<CartaoEmAndamento dados={dados(13)} />)
    expect(screen.getByText('Ver todas (13)')).toBeTruthy()
    expect(container.querySelectorAll('details li')).toHaveLength(3)
  })
  it('sem compras, avisa', () => {
    render(<CartaoEmAndamento dados={dados(0)} />)
    expect(screen.getByText(/Nenhuma compra nesta fatura ainda/)).toBeTruthy()
  })
})
