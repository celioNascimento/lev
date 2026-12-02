import { render, screen, within } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'

vi.mock('@/app/contas/acoes', () => ({ definirCategoriaInvestimentoAcao: vi.fn(), tirarCategoriaInvestimentoAcao: vi.fn() }))
import { PainelInstituicao } from './PainelInstituicao'
import type { Investimento } from '@/lib/financas/investimentos'
import { dadosDaInstituicao } from '@/lib/financas/investimentos-telas'

const lista: Investimento[] = [
  { id: 'a', nome: 'CPLE3', tipo: 'EQUITY', subtipo: 'STOCK', saldo: 3000, valorAplicado: null, instituicao: 'Clear' },
  { id: 'b', nome: 'ITUB3', tipo: 'EQUITY', subtipo: 'STOCK', saldo: 1000, valorAplicado: null, instituicao: 'Clear' },
  { id: 'c', nome: 'HGBS11', tipo: 'EQUITY', subtipo: 'REAL_ESTATE_FUND', saldo: 1000, valorAplicado: null, emissor: 'HEDGE BRASIL SHOPPING FDO INV IMOB', instituicao: 'Clear', categoria: 'Renda' },
  { id: 'd', nome: 'CDB - NU FINANCEIRA S.A. - X', tipo: 'FIXED_INCOME', subtipo: 'CDB', saldo: 5000, valorAplicado: 4000, instituicao: 'Nubank' },
]

function tela(slug: string) {
  const dados = dadosDaInstituicao(lista, slug)
  if (!dados) throw new Error('instituição não encontrada')
  return render(<PainelInstituicao {...dados} />)
}

describe('PainelInstituicao', () => {
  it('título é a instituição e há seta para voltar à visão geral', () => {
    tela('clear')
    expect(screen.getByRole('heading', { level: 1, name: 'Clear' })).toBeTruthy()
    const voltar = screen.getAllByRole('link').find((l) => l.getAttribute('href') === '/contas/investimentos')
    expect(voltar).toBeTruthy()
  })

  it('o trio é só da instituição: total de Clear, sem o CDB do Nubank', () => {
    const { container } = tela('clear')
    expect(screen.getAllByText('R$ 5.000,00').length).toBeGreaterThan(0)
    expect(container.textContent).not.toContain('CDB Nu Financeira')
  })

  it('separa em tipos (ações e FIIs) com a rosca por tipo e a % de cada um na instituição', () => {
    tela('clear')
    expect(screen.getByRole('img', { name: 'Proporção de Clear por tipo de ativo: Ações 80%, Fundos imobiliários (FIIs) 20%' })).toBeTruthy()
    const secao = screen.getByRole('region', { name: 'Por tipo de ativo' })
    expect(secao.textContent).toContain('2 ativos · 80% de Clear')
    expect(secao.textContent).toContain('1 ativo · 20% de Clear')
  })

  it('cada tipo é um bloco que abre e fecha; só o maior começa aberto', () => {
    const { container } = tela('clear')
    const blocos = container.querySelectorAll('details')
    expect(blocos).toHaveLength(2)
    expect(blocos[0].open).toBe(true)
    expect(blocos[1].open).toBe(false)
  })

  it('mostra os tickers com valor, % do tipo e % da instituição; FII traz o nome do fundo', () => {
    const { container } = tela('clear')
    const itens = within(container as HTMLElement).getAllByRole('listitem')
    const cple = itens.find((li) => li.textContent?.includes('CPLE3') && li.textContent.includes('R$ 3.000,00'))
    expect(cple?.textContent).toContain('75% do tipo · 60% de Clear')
    expect(container.textContent).toContain('Hedge Brasil Shopping')
    expect(container.textContent).toContain('HGBS11')
  })

  it('mantém "Dar categoria" nos ativos e mostra a categoria já dada', () => {
    const { container } = tela('clear')
    expect(container.textContent).toContain('Renda')
    expect(screen.getAllByText(/categoria/i).length).toBeGreaterThan(0)
  })

  it('renda fixa mostra o nome do título no lugar do ticker e o lucro quando o banco informa', () => {
    const { container } = tela('nubank')
    expect(container.textContent).toContain('CDB Nu Financeira')
    expect(container.textContent).toContain('+ R$ 1.000,00')
    expect(screen.queryByText(/informa o valor aplicado/)).toBeNull()
  })

  it('avisa sobre Aplicado e Lucro quando nenhum ativo informa valor aplicado', () => {
    tela('clear')
    expect(screen.getByText(/Nenhuma aplicação aqui informa o valor aplicado/)).toBeTruthy()
  })
})
