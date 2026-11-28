import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { PainelPrevisao } from './PainelPrevisao'
import type { Previsao } from '@/lib/financas/previsao'

const previsao: Previsao = {
  mes: '2026-12',
  parcelas: [{ descricao: 'SOFA', grupo: 'Casa e contas', valor: 400, atual: 3, total: 3 }],
  totalParcelas: 400,
  totalMedia: 1200,
  gastoPrevisto: 1600,
  renda: 5000,
  sobraPrevista: 3400,
  porGrupo: [{ grupo: 'Mercado', parcelas: 0, media: 800, total: 800 }, { grupo: 'Casa e contas', parcelas: 400, media: 400, total: 800 }],
  mesesNaMedia: ['2026-09', '2026-10'],
}

describe('PainelPrevisao', () => {
  it('mostra quanto deve sobrar, as categorias e as parcelas', () => {
    render(<PainelPrevisao previsao={previsao} mes="2026-12" mesAtual="2026-11" />)
    expect(screen.getByText('Previsão: deve sobrar')).toBeTruthy()
    expect(screen.getByText(/3\.400,00/)).toBeTruthy()
    expect(screen.getByText('Mercado')).toBeTruthy()
    expect(screen.getByText(/parcela 3\/3/)).toBeTruthy()
    expect(screen.getByText(/média dos últimos 2 meses/)).toBeTruthy()
  })
  it('sem renda, mostra o gasto previsto e convida a informar a renda', () => {
    render(<PainelPrevisao previsao={{ ...previsao, renda: null, sobraPrevista: null }} mes="2026-12" mesAtual="2026-11" />)
    expect(screen.getByText(/Previsão de gastos em dezembro/)).toBeTruthy()
    expect(screen.getByRole('link', { name: 'Informar renda' }).getAttribute('href')).toBe('/contas/saude')
  })
  it('sem mês fechado, explica que só há parcelas', () => {
    render(<PainelPrevisao previsao={{ ...previsao, mesesNaMedia: [], totalMedia: 0 }} mes="2026-12" mesAtual="2026-11" />)
    expect(screen.getByText(/Ainda não há um mês fechado/)).toBeTruthy()
  })
})
