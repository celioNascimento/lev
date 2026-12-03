import { render, screen, within } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { PainelCategoria } from './PainelCategoria'
import { PainelMes } from './PainelMes'
import { gastosDaCategoria } from '@/lib/financas/gastos-categoria'
import { montarPainel } from '@/lib/financas/painel'
import { resumoCaixa } from '@/lib/financas/caixa'
import type { TransacaoBruta } from '@/lib/financas/tipos'

vi.mock('next/navigation', () => ({ useRouter: () => ({ refresh: () => {} }) }))
vi.mock('@/app/contas/acoes', () => ({ dividirLancamentoAcao: vi.fn(), abrirOcultacaoAcao: vi.fn(), ocultarLancamentoAcao: vi.fn(), mostrarLancamentoAcao: vi.fn(), desfazerDivisaoAcao: vi.fn(), lerDivisaoAcao: vi.fn(), corrigirCategoriaAcao: vi.fn(), contarSemelhantesAcao: vi.fn(), salvarNotaAcao: vi.fn(), escolherMesFaturaAcao: vi.fn() }))

const tx = (o: Partial<TransacaoBruta>): TransacaoBruta => ({
  id: Math.random().toString(), descricao: 'X', valor: -10, tipo: 'DEBIT',
  data: '2026-11-05T15:00:00Z', categoria: 'Groceries', contaTipo: 'BANK', ...o,
})
const GRUPOS = ['Mercado', 'Casa']

describe('PainelCategoria', () => {
  it('lista as compras do maior para o menor, com a origem, e o total no topo', () => {
    const dados = [tx({ descricao: 'Padaria', valor: -15 }), tx({ descricao: 'Mercado grande', valor: -300 })]
    render(<PainelCategoria dados={gastosDaCategoria(dados, '2026-11', 'Mercado')} mesAtual="2026-11" grupos={GRUPOS} />)
    const itens = within(screen.getByRole('region', { name: 'Compras de Mercado' })).getAllByRole('listitem')
    expect(itens[0].textContent).toMatch(/Mercado grande/)
    expect(itens[1].textContent).toMatch(/Padaria/)
    expect(itens[0].textContent).toMatch(/05\/11 · Conta/)
    expect(screen.getAllByText(/315,00/).length).toBeGreaterThan(0)
    // Compras · Gastos (centro, em destaque) · Do que saiu
    expect(screen.getByRole('heading', { level: 1, name: 'Mercado' })).toBeTruthy()
    expect(screen.getByText('Gastos').nextElementSibling?.className).toContain('text-xl')
    expect(screen.getByText('Compras').nextElementSibling?.textContent).toBe('2')
  })

  it('cada compra tem o botão para mudar a categoria', () => {
    const dados = [tx({ descricao: 'Padaria', valor: -15 })]
    render(<PainelCategoria dados={gastosDaCategoria(dados, '2026-11', 'Mercado')} mesAtual="2026-11" grupos={GRUPOS} />)
    expect(screen.getByRole('button', { name: /Mudar categoria/ })).toBeTruthy()
  })

  it('mostra parcela e estorno, e avisa quando a categoria está vazia', () => {
    const dados = [tx({ descricao: 'Sofá 2/10', valor: 300, contaTipo: 'CREDIT', data: '2026-10-20T15:00:00Z' }), tx({ descricao: 'Estorno', valor: -40, contaTipo: 'CREDIT', data: '2026-10-21T15:00:00Z' })]
    const cfg = { fechamento: 30, vencimento: 7 }
    const { unmount } = render(<PainelCategoria dados={gastosDaCategoria(dados, '2026-11', 'Mercado', [], cfg)} mesAtual="2026-11" grupos={GRUPOS} />)
    expect(screen.getByText(/parcela 2\/10/)).toBeTruthy()
    expect(screen.getByText(/Cartão · estorno/)).toBeTruthy()
    unmount()
    render(<PainelCategoria dados={gastosDaCategoria([], '2026-11', 'Viagem')} mesAtual="2026-11" grupos={GRUPOS} />)
    expect(screen.getByText('Nenhum gasto nesta categoria neste mês.')).toBeTruthy()
  })

  it('tem a troca de mês e não tem a seta de voltar ao lado do menu', () => {
    render(<PainelCategoria dados={gastosDaCategoria([], '2026-10', 'Mercado')} mesAtual="2026-11" grupos={GRUPOS} />)
    expect(screen.getByRole('link', { name: 'Mês anterior' })).toBeTruthy()
    expect(screen.queryByRole('link', { name: /^Voltar/ })).toBeNull()
  })
})

describe('Onde o dinheiro foi (PainelMes)', () => {
  it('cada categoria é um link para a lista dela, mantendo o mês', () => {
    const dados = [tx({ valor: -250 })]
    const cfg = { fechamento: null, vencimento: 7 }
    render(<PainelMes painel={montarPainel(dados, '2026-11')} caixa={resumoCaixa(dados, '2026-11', '2026-11-28', cfg, null)} cartoes={[]} mes="2026-11" mesAtual="2026-11" />)
    expect(screen.getByRole('link', { name: 'Ver os gastos de Mercado' }).getAttribute('href')).toBe('/contas/categoria?grupo=Mercado&mes=2026-11')
  })
})

describe('PainelCategoria — subcategorias', () => {
  it('mostra a divisão por subcategoria quando existe alguma', () => {
    const dados = {
      mes: '2026-11', grupo: 'Casa e contas', total: 700, quantidade: 2, participacao: 40,
      gastos: [
        { id: 'a', descricao: 'Condominio', nota: null, sub: 'Condomínio', valor: 500, dia: '2026-11-05', origem: 'conta' as const, parcela: null },
        { id: 'b', descricao: 'CEMIG', nota: null, sub: null, valor: 200, dia: '2026-11-08', origem: 'conta' as const, parcela: null },
      ],
      porSub: [{ sub: 'Condomínio', total: 500, quantidade: 1 }, { sub: null, total: 200, quantidade: 1 }],
    }
    render(<PainelCategoria dados={dados} mesAtual="2026-11" grupos={['Casa e contas']} />)
    expect(screen.getByRole('region', { name: /Subcategorias de Casa e contas/ })).toBeTruthy()
    expect(screen.getByText('Sem subcategoria')).toBeTruthy()
  })
  it('sem nenhuma subcategoria, não mostra a divisão', () => {
    const dados = { mes: '2026-11', grupo: 'Lazer', total: 50, quantidade: 1, participacao: 5, gastos: [{ id: 'a', descricao: 'Cinema', nota: null, sub: null, valor: 50, dia: '2026-11-05', origem: 'conta' as const, parcela: null }], porSub: [{ sub: null, total: 50, quantidade: 1 }] }
    render(<PainelCategoria dados={dados} mesAtual="2026-11" grupos={['Lazer']} />)
    expect(screen.queryByRole('region', { name: /Subcategorias/ })).toBeNull()
  })
})
