import { render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { PainelCartao } from './PainelCartao'
import { montarPainelCartao } from '@/lib/financas/cartao'
import type { TransacaoBruta } from '@/lib/financas/tipos'

vi.mock('next/navigation', () => ({ useRouter: () => ({ refresh: () => {} }) }))
vi.mock('@/app/contas/acoes', () => ({ corrigirCategoriaAcao: vi.fn(), contarSemelhantesAcao: vi.fn() }))

const compra = (o: Partial<TransacaoBruta>): TransacaoBruta => ({
  id: Math.random().toString(), descricao: 'LOJA', valor: 50, tipo: 'DEBIT',
  data: '2026-11-10T15:00:00Z', categoria: 'Groceries', contaTipo: 'CREDIT', ...o,
})
const cartao = { nome: 'Cartão', faturaAtual: 3405.96, limite: 8450, limiteDisponivel: 3194.04, fechamento: null, vencimento: null }
const dados = [compra({ descricao: 'SUPER 1', valor: 120 }), compra({ descricao: 'FARMA 2/4', valor: 300, categoria: 'Pharmacy' })]

describe('PainelCartao', () => {
  it('mostra fatura, limite, compras por dia e parcelas', () => {
    render(<PainelCartao painel={montarPainelCartao(dados, '2026-11', null)} cartoes={[cartao]} mes="2026-11" mesAtual="2026-11" grupo={null} />)
    expect(screen.getByText('Fatura atual do cartão')).toBeTruthy()
    expect(screen.getAllByText(/3\.405,96/).length).toBeGreaterThan(0)
    expect(screen.getByText('FARMA 2/4', { selector: 'span.block' })).toBeTruthy()
    expect(screen.getByText(/parcela 2 de 4/)).toBeTruthy()
    expect(screen.getByRole('heading', { name: 'Compras de novembro' })).toBeTruthy()
    expect(screen.getByText(/ainda vão chegar/)).toBeTruthy()
    expect(screen.getByText(/passa da fatura/)).toBeTruthy()
  })
  it('filtros de categoria viram links e marcam o ativo', () => {
    render(<PainelCartao painel={montarPainelCartao(dados, '2026-11', 'Saúde')} cartoes={[cartao]} mes="2026-11" mesAtual="2026-11" grupo="Saúde" />)
    const saude = screen.getByRole('link', { name: /^Saúde/ })
    expect(saude.getAttribute('aria-current')).toBe('true')
    expect(saude.getAttribute('href')).toBe('/contas/cartao?mes=2026-11&grupo=Sa%C3%BAde')
    expect(screen.getByRole('link', { name: 'Tudo' }).getAttribute('href')).toBe('/contas/cartao?mes=2026-11')
    // Botões grandes o bastante para o dedo (mínimo 44 px) e sem rolagem lateral.
    expect(saude.className).toContain('min-h-11')
    expect(screen.getByRole('list', { name: 'Filtrar por categoria' }).className).toContain('flex-wrap')
    expect(screen.queryByText('SUPER 1', { selector: 'span.block' })).toBeNull()
  })
  it('sem compras, explica', () => {
    render(<PainelCartao painel={montarPainelCartao([], '2026-11', null)} cartoes={[cartao]} mes="2026-11" mesAtual="2026-11" grupo={null} />)
    expect(screen.getByText(/Nenhuma compra no cartão/)).toBeTruthy()
  })
})
