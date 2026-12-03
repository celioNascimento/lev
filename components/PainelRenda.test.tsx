import { render, screen, within } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { PainelRenda } from './PainelRenda'
import { entradasDaCategoria } from '@/lib/financas/renda'
import type { RegraUsuario, TransacaoBruta } from '@/lib/financas/tipos'

vi.mock('next/navigation', () => ({ useRouter: () => ({ refresh: () => {} }) }))
vi.mock('@/app/contas/acoes', () => ({ dividirLancamentoAcao: vi.fn(), abrirOcultacaoAcao: vi.fn(), ocultarLancamentoAcao: vi.fn(), mostrarLancamentoAcao: vi.fn(), desfazerDivisaoAcao: vi.fn(), lerDivisaoAcao: vi.fn(), corrigirCategoriaAcao: vi.fn(), corrigirCategoriaRendaAcao: vi.fn(), contarSemelhantesAcao: vi.fn(), salvarNotaAcao: vi.fn() }))

const tx = (o: Partial<TransacaoBruta>): TransacaoBruta => ({
  id: Math.random().toString(), descricao: 'Pix', valor: 100, tipo: 'CREDIT',
  data: '2026-11-05T15:00:00Z', categoria: 'Transfers', contaTipo: 'BANK', ...o,
})
const GRUPOS = ['Salário', '13º salário', 'Rendimentos']
const regras: RegraUsuario[] = [{ grupo: 'Salário', contem: 'empresa x', natureza: 'renda' }]

describe('PainelRenda', () => {
  it('lista as entradas da categoria, da maior para a menor, com o total no topo', () => {
    const dados = [tx({ descricao: 'EMPRESA X A', valor: 4000 }), tx({ descricao: 'EMPRESA X B', valor: 500 }), tx({ descricao: 'Pix amigo', valor: 50 })]
    render(<PainelRenda dados={entradasDaCategoria(dados, '2026-11', 'Salário', regras)} mesAtual="2026-11" gruposRenda={GRUPOS} />)
    const itens = within(screen.getByRole('region', { name: 'Entradas de Salário' })).getAllByRole('listitem')
    expect(itens).toHaveLength(2)
    expect(itens[0].textContent).toMatch(/EMPRESA X A/)
    expect(itens[0].textContent).toMatch(/05\/11/)
    expect(itens[1].textContent).toMatch(/EMPRESA X B/)
    expect(screen.getByRole('heading', { level: 1, name: 'Salário' })).toBeTruthy()
    expect(screen.getAllByText(/4\.500,00/).length).toBeGreaterThan(0)
    expect(screen.getByText('Entradas').nextElementSibling?.textContent).toBe('2')
  })

  it('cada entrada tem o botão para mudar a categoria de renda, e o mês não passa do atual', () => {
    const dados = [tx({ descricao: 'EMPRESA X A', valor: 4000 })]
    render(<PainelRenda dados={entradasDaCategoria(dados, '2026-11', 'Salário', regras)} mesAtual="2026-11" gruposRenda={GRUPOS} />)
    const item = screen.getByText('EMPRESA X A').closest('li') as HTMLElement
    expect(within(item).getByRole('button', { name: /Salário/ })).toBeTruthy()
    expect(screen.queryByRole('link', { name: 'Próximo mês' })).toBeNull()
    expect(screen.getByRole('link', { name: 'Mês anterior' }).getAttribute('href')).toBe('/contas/renda?mes=2026-10&categoria=Sal%C3%A1rio')
  })

  it('em "Sem categoria" explica o que fazer; sem entradas, avisa', () => {
    const dados = [tx({ descricao: 'Pix amigo', valor: 50 })]
    const { rerender } = render(<PainelRenda dados={entradasDaCategoria(dados, '2026-11', 'Sem categoria', [])} mesAtual="2026-11" gruposRenda={GRUPOS} />)
    expect(screen.getByText(/ainda não têm categoria/)).toBeTruthy()
    rerender(<PainelRenda dados={entradasDaCategoria([], '2026-11', 'Salário', [])} mesAtual="2026-11" gruposRenda={GRUPOS} />)
    expect(screen.getByText('Nenhuma entrada nesta categoria neste mês.')).toBeTruthy()
  })
})
