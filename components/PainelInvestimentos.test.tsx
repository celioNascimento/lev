import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import { PainelInvestimentos } from './PainelInvestimentos'
import { montarPainelInvestimentos, type Investimento } from '@/lib/financas/investimentos'

const lista: Investimento[] = [
  { id: 'a', nome: 'CPLE3', tipo: 'EQUITY', subtipo: 'STOCK', saldo: 3000, valorAplicado: null, instituicao: 'Clear' },
  { id: 'b', nome: 'ITUB3', tipo: 'EQUITY', subtipo: 'STOCK', saldo: 1000, valorAplicado: null, instituicao: 'Clear' },
  { id: 'c', nome: 'CDB - NU FINANCEIRA S.A. - X', tipo: 'FIXED_INCOME', subtipo: 'CDB', saldo: 6000, valorAplicado: 4000, instituicao: 'Nubank' },
]

describe('PainelInvestimentos (visão geral)', () => {
  it('mostra o trio da carteira toda no cabeçalho', () => {
    render(<PainelInvestimentos painel={montarPainelInvestimentos(lista)} />)
    expect(screen.getByRole('heading', { level: 1, name: 'Investimentos' })).toBeTruthy()
    expect(screen.getByText('Aplicado')).toBeTruthy()
    expect(screen.getByText('Lucro')).toBeTruthy()
    expect(screen.getAllByText('R$ 10.000,00').length).toBeGreaterThan(0)
  })

  it('lista cada instituição, da maior para a menor, com valor e % do total, e cada uma leva à sua tela', () => {
    render(<PainelInvestimentos painel={montarPainelInvestimentos(lista)} />)
    const secao = screen.getByRole('region', { name: 'Por instituição' })
    const links = within(secao).getAllByRole('link')
    expect(links.map((l) => l.getAttribute('href'))).toEqual(['/contas/investimentos/nubank', '/contas/investimentos/clear'])
    expect(links[0].textContent).toContain('Nubank')
    expect(links[0].textContent).toContain('60% do total')
    expect(links[0].textContent).toContain('R$ 6.000,00')
    expect(links[1].textContent).toContain('40% do total')
  })

  it('desenha a rosca com a proporção por instituição para o leitor de tela', () => {
    render(<PainelInvestimentos painel={montarPainelInvestimentos(lista)} />)
    expect(screen.getByRole('img', { name: 'Proporção do total por instituição: Nubank 60%, Clear 40%' })).toBeTruthy()
  })

  it('não mostra mais evolução, "Como o total se divide", chips de filtro nem tipos e tickers', () => {
    const { container } = render(<PainelInvestimentos painel={montarPainelInvestimentos(lista)} />)
    expect(screen.queryByText('Evolução')).toBeNull()
    expect(screen.queryByText('Como o total se divide')).toBeNull()
    expect(screen.queryByRole('group', { name: 'Filtrar por instituição' })).toBeNull()
    expect(container.textContent).not.toContain('CPLE3')
  })

  it('explica Aplicado e Lucro só quando há aplicações sem valor informado', () => {
    const { rerender } = render(<PainelInvestimentos painel={montarPainelInvestimentos(lista)} />)
    expect(screen.getByText(/Só 1 aplicação informa o valor aplicado/)).toBeTruthy()
    rerender(<PainelInvestimentos painel={montarPainelInvestimentos([lista[2]])} />)
    expect(screen.queryByText(/informa o valor aplicado/)).toBeNull()
  })

  it('sem investimentos, explica', () => {
    render(<PainelInvestimentos painel={montarPainelInvestimentos([])} />)
    expect(screen.getByText(/Nenhum investimento lido/)).toBeTruthy()
    expect(screen.queryByRole('region', { name: 'Por instituição' })).toBeNull()
  })

  it('com uma instituição só, a rosca é inteira e a lista tem uma linha', () => {
    render(<PainelInvestimentos painel={montarPainelInvestimentos([lista[0]])} />)
    expect(screen.getByRole('img', { name: /Clear 100%/ })).toBeTruthy()
    expect(within(screen.getByRole('region', { name: 'Por instituição' })).getAllByRole('link')).toHaveLength(1)
  })

  it('com mais de 6 instituições, a rosca junta o resto em "Outros" mas a lista mostra todas', () => {
    const muitas: Investimento[] = Array.from({ length: 8 }, (_, i) => ({ id: `i${i}`, nome: `X${i}`, tipo: 'EQUITY', subtipo: 'STOCK', saldo: 1000 - i * 10, valorAplicado: null, instituicao: `Banco ${i}` }))
    render(<PainelInvestimentos painel={montarPainelInvestimentos(muitas)} />)
    expect(screen.getByRole('img', { name: /Outros/ })).toBeTruthy()
    expect(within(screen.getByRole('region', { name: 'Por instituição' })).getAllByRole('link')).toHaveLength(8)
  })

  it('cores seguem o tema (sem azul fixo)', () => {
    const { container } = render(<PainelInvestimentos painel={montarPainelInvestimentos(lista)} />)
    expect(container.innerHTML).not.toContain('#1e1c6e')
    expect(container.innerHTML).toContain('var(--tema-serie-1)')
  })
})

describe('PainelInvestimentos: atalhos no ⋮', () => {
  it('o ⋮ leva a adicionar outro banco ou corretora e aos nomes dos bancos', async () => {
    const u = userEvent.setup()
    render(<PainelInvestimentos painel={montarPainelInvestimentos(lista)} />)
    expect(screen.queryByRole('region', { name: 'Dados' })).toBeNull()
    await u.click(screen.getByRole('button', { name: 'Mais ações' }))
    const menu = within(screen.getByRole('dialog', { name: 'Mais ações' }))
    expect(menu.getByRole('link', { name: /^Adicionar outro banco/ }).getAttribute('href')).toBe('/contas/configuracoes/adicionar-banco')
    expect(menu.getByRole('link', { name: /^Nomes dos bancos/ }).getAttribute('href')).toBe('/contas/configuracoes/nomes-dos-bancos')
  })
  it('o ⋮ aparece mesmo sem investimentos lidos', async () => {
    const u = userEvent.setup()
    render(<PainelInvestimentos painel={montarPainelInvestimentos([])} />)
    await u.click(screen.getByRole('button', { name: 'Mais ações' }))
    expect(within(screen.getByRole('dialog', { name: 'Mais ações' })).getByRole('link', { name: /^Nomes dos bancos/ })).toBeTruthy()
  })
})
