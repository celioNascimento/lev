import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { PainelInvestimentos } from './PainelInvestimentos'
import { montarPainelInvestimentos } from '@/lib/financas/investimentos'

const base = { tipo: 'FIXED_INCOME', subtipo: 'CDB' }
const lista = [
  { id: 'f', nome: 'NU RESERVA IMEDIATA FUNDO DE INVESTIMENTO', tipo: 'MUTUAL_FUND', subtipo: null, saldo: 10000, valorAplicado: null },
  ...Array.from({ length: 10 }, (_, i) => ({ id: `c${i}`, nome: 'CDB - NU FINANCEIRA S.A. - X', ...base, saldo: 100 + i, valorAplicado: 90 })),
]

describe('PainelInvestimentos', () => {
  it('mostra total, lucro, divisão por tipo e o aviso de cobertura', () => {
    render(<PainelInvestimentos painel={montarPainelInvestimentos(lista)} />)
    expect(screen.getByText('Investido no Nubank')).toBeTruthy()
    expect(screen.getAllByText('Fundos').length).toBeGreaterThan(0)
    expect(screen.getByText(/10 de 11 aplicações/)).toBeTruthy()
    expect(screen.getAllByText(/^\+ R\$/).length).toBeGreaterThan(0)
  })
  it('dobra a lista longa em "Ver as outras"', () => {
    render(<PainelInvestimentos painel={montarPainelInvestimentos(lista)} />)
    expect(screen.getByText('Ver as outras 3 aplicações')).toBeTruthy()
  })
  it('sem investimentos, explica', () => {
    render(<PainelInvestimentos painel={montarPainelInvestimentos([])} />)
    expect(screen.getByText(/Nenhum investimento lido/)).toBeTruthy()
  })
})
