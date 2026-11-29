import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { PainelCartoes, type CartaoNaLista } from './PainelCartoes'
import type { ConferenciaFatura } from '@/lib/financas/fatura-exata'

const conf = (o: Partial<ConferenciaFatura>): ConferenciaFatura => ({ mes: '2026-12', totalApp: 1000, fechamento: '2026-11-30', vencimento: '2026-12-07', soma: 1000, diferenca: 0, situacao: 'confere', status: 'aberta', compras: [], vizinhas: [], ...o })
const cartoes: CartaoNaLista[] = [
  { id: 'k1', nome: 'Nubank', conferencia: conf({ totalApp: 2906.41, soma: 2906.41 }), limite: { limite: 6600, usado: 2906.41, disponivel: 3693.59 } },
  { id: 'k2', nome: 'Inter', conferencia: conf({ totalApp: 0, soma: 0 }), limite: null },
  { id: 'k3', nome: 'C6', conferencia: conf({ totalApp: 500, soma: 500, status: 'paga' }), limite: null },
]

describe('PainelCartoes', () => {
  it('lista um resumo por cartão, cada um levando à sua tela', () => {
    render(<PainelCartoes cartoes={cartoes} />)
    expect(screen.getByRole('link', { name: 'Abrir Nubank' }).getAttribute('href')).toBe('/contas/cartao/k1')
    expect(screen.getByRole('link', { name: 'Abrir Inter' }).getAttribute('href')).toBe('/contas/cartao/k2')
    expect(screen.getByRole('link', { name: 'Abrir C6' }).getAttribute('href')).toBe('/contas/cartao/k3')
  })
  it('o total do topo soma só as faturas ainda não pagas', () => {
    render(<PainelCartoes cartoes={cartoes} />)
    expect(screen.getByText('Faturas em aberto')).toBeTruthy()
    expect(screen.getAllByText(/2\.906,41/).length).toBeGreaterThan(0)
    expect(screen.queryByText(/3\.406,41/)).toBeNull()
  })
  it('sem cartões, explica', () => {
    render(<PainelCartoes cartoes={[]} />)
    expect(screen.getByText(/Nenhum cartão conectado/)).toBeTruthy()
  })
})
