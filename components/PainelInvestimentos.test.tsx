import { fireEvent, render, screen, within } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'

vi.mock('@/app/contas/acoes', () => ({ definirCategoriaInvestimentoAcao: vi.fn(), tirarCategoriaInvestimentoAcao: vi.fn() }))
import { PainelInvestimentos } from './PainelInvestimentos'
import { montarPainelInvestimentos } from '@/lib/financas/investimentos'

const base = { tipo: 'FIXED_INCOME', subtipo: 'CDB' }
const lista = [
  { id: 'f', nome: 'NU RESERVA IMEDIATA FUNDO DE INVESTIMENTO', tipo: 'MUTUAL_FUND', subtipo: null, saldo: 10000, valorAplicado: null },
  ...Array.from({ length: 10 }, (_, i) => ({ id: `c${i}`, nome: 'CDB - NU FINANCEIRA S.A. - X', ...base, saldo: 100 + i, valorAplicado: 90 })),
]

describe('PainelInvestimentos', () => {
  it('mostra total consolidado: com valor aplicado, sem valor e lucro', () => {
    render(<PainelInvestimentos painel={montarPainelInvestimentos(lista)} />)
    expect(screen.getByText('Total investido')).toBeTruthy()
    expect(screen.getByRole('heading', { level: 1, name: 'Investimentos' })).toBeTruthy()
    expect(screen.getAllByText('Fundos').length).toBeGreaterThan(0)
    expect(screen.getByText('Total investido (11)')).toBeTruthy()
    expect(screen.getByText('Lucro calculado em 10 de 11')).toBeTruthy()
    expect(screen.getByText('Lucro não informado pelo banco (1)')).toBeTruthy()
    expect(screen.getAllByText(/^\+ R\$/).length).toBeGreaterThan(0)
  })
  it('"Suas aplicações": filtro Todos + instituições, ações separadas de FIIs e totais do filtro', () => {
    const clear = [
      { id: 'a', nome: 'CPLE3', tipo: 'EQUITY', subtipo: 'STOCK', saldo: 3000, valorAplicado: null, instituicao: 'Clear' },
      { id: 'b', nome: 'ITUB3', tipo: 'EQUITY', subtipo: 'STOCK', saldo: 1000, valorAplicado: null, instituicao: 'Clear' },
      { id: 'c', nome: 'HGBS11', tipo: 'EQUITY', subtipo: 'REAL_ESTATE_FUND', saldo: 1000, valorAplicado: null, emissor: 'HEDGE BRASIL SHOPPING FDO INV IMOB', instituicao: 'Clear' },
      { id: 'd', nome: 'CDB - NU FINANCEIRA S.A. - X', ...base, saldo: 5000, valorAplicado: 4000, instituicao: 'Nubank' },
    ]
    render(<PainelInvestimentos painel={montarPainelInvestimentos(clear)} />)
    const secao = screen.getByRole('region', { name: 'Suas aplicações' })
    // Todos: as duas instituições, total geral
    expect(secao.textContent).toContain('Clear')
    expect(secao.textContent).toContain('Nubank')
    expect(secao.textContent).toContain('R$ 10.000,00')
    expect(secao.textContent).toContain('Ações')
    expect(secao.textContent).toContain('Fundos imobiliários (FIIs)')
    expect(secao.textContent).toContain('Hedge Brasil Shopping')
    expect(screen.queryByRole('region', { name: 'Onde está o dinheiro' })).toBeNull()
    // Filtrando a Clear: some o Nubank e o total e as % passam a ser da Clear
    fireEvent.click(within(secao).getByRole('button', { name: 'Clear' }))
    expect(within(secao).getByRole('button', { name: 'Clear' }).getAttribute('aria-pressed')).toBe('true')
    expect(secao.textContent).not.toContain('CDB Nu Financeira')
    expect(secao.textContent).toContain('Clear · 50% do total')
    expect(secao.textContent).toContain('R$ 5.000,00')
    expect(secao.textContent).toContain('60% de Clear')
    fireEvent.click(within(secao).getByRole('button', { name: 'Todos' }))
    expect(secao.textContent).toContain('CDB Nu Financeira')
  })
  it('com uma instituição só, não mostra o filtro', () => {
    render(<PainelInvestimentos painel={montarPainelInvestimentos([{ id: 'a', nome: 'CPLE3', tipo: 'EQUITY', subtipo: 'STOCK', saldo: 100, valorAplicado: null, instituicao: 'Clear' }])} />)
    expect(screen.queryByRole('group', { name: 'Filtrar por instituição' })).toBeNull()
  })
  it('evolução: avisa enquanto há só um dia e mostra a curva com dois ou mais', () => {
    const { rerender } = render(<PainelInvestimentos painel={montarPainelInvestimentos(lista)} evolucao={[{ dia: '2026-11-28', saldo: 100, lucro: 10 }]} />)
    expect(screen.getByText(/começou a guardar o histórico/)).toBeTruthy()
    rerender(<PainelInvestimentos painel={montarPainelInvestimentos(lista)} evolucao={[{ dia: '2026-11-28', saldo: 100, lucro: 10 }, { dia: '2026-11-29', saldo: 110, lucro: 15 }]} />)
    expect(screen.getByRole('img', { name: /Saldo de/ })).toBeTruthy()
    expect(screen.getByText(/Lucro no período: \+ R\$ 5,00/)).toBeTruthy()
  })
  it('sem investimentos, explica', () => {
    render(<PainelInvestimentos painel={montarPainelInvestimentos([])} />)
    expect(screen.getByText(/Nenhum investimento lido/)).toBeTruthy()
  })
  it('cabeçalho: total no meio em destaque; texto não cita um banco só', () => {
    render(<PainelInvestimentos painel={montarPainelInvestimentos(lista)} />)
    const total = screen.getAllByText(/^R\$ /).find((e) => e.className.includes('text-xl'))
    expect(total).toBeTruthy()
    expect(screen.queryByText(/investido no Nubank/)).toBeNull()
    expect(screen.getByText(/contam só as 10 aplicações/)).toBeTruthy()
  })
  it('cores seguem o tema (sem azul fixo) e as seções têm âncora para o ⋮', () => {
    const { container } = render(<PainelInvestimentos painel={montarPainelInvestimentos(lista)} evolucao={[{ dia: '2026-11-28', saldo: 100, lucro: 10 }, { dia: '2026-11-29', saldo: 110, lucro: 15 }]} />)
    expect(container.innerHTML).not.toContain('#1e1c6e')
    expect(container.querySelector('#evolucao')).toBeTruthy()
    expect(container.querySelector('#aplicacoes')).toBeTruthy()
  })
})
