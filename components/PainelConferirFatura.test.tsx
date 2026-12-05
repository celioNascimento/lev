import { render, screen, within } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'

vi.mock('next/navigation', () => ({ useRouter: () => ({ refresh: () => {} }) }))
vi.mock('@/app/contas/acoes', () => ({ salvarFaturaMesAcao: vi.fn(), apagarFaturaMesAcao: vi.fn(), colocarCompraNaFaturaAcao: vi.fn(), voltarCompraAoPadraoAcao: vi.fn() }))

import type { ConferenciaFatura } from '@/lib/financas/fatura-exata'
import { PainelConferirFatura } from './PainelConferirFatura'
import { PainelEscolherCartao } from './PainelEscolherCartao'

const conf: ConferenciaFatura = {
  mes: '2026-12', totalApp: 3402.86, fechamento: '2026-11-30', vencimento: '2026-12-07', soma: 3402.86, diferenca: 0,
  situacao: 'confere', status: 'fechada', compras: [], vizinhas: [],
}

describe('PainelConferirFatura', () => {
  const montar = () => render(<PainelConferirFatura cartaoId="k1" nome="Nubank" conferencia={conf} digitada={{ total: 3402.86, fechamento: null, vencimento: null }} sugestaoPluggy={null} mesAberta="2027-01" />)

  it('tela própria: título, cartão e os cards separados (total do app, compras desta fatura e perto do fechamento)', () => {
    montar()
    expect(screen.getByRole('heading', { name: 'Conferir fatura com o app' })).toBeTruthy()
    expect(screen.getByText('Nubank')).toBeTruthy()
    expect(within(screen.getByRole('region', { name: 'Conferir com o app do cartão' })).getByText('Compras lidas pelo Levia')).toBeTruthy()
    expect(screen.getByRole('region', { name: 'Compras desta fatura' })).toBeTruthy()
    expect(screen.getByRole('region', { name: 'Compras de faturas ao lado' })).toBeTruthy()
    // As faturas anteriores não ficam mais numa faixa que desliza: o mês se troca na barra.
    expect(screen.queryByRole('navigation', { name: 'Faturas' })).toBeNull()
  })
  it('o mês se troca na barra, mantendo o cartão, sem passar da fatura aberta', () => {
    montar()
    const nav = within(screen.getByRole('navigation', { name: 'Escolher o mês' }))
    expect(nav.getByRole('link', { name: 'Mês anterior' }).getAttribute('href')).toBe('/contas/configuracoes/conferir-fatura?mes=2026-11&cartao=k1')
    expect(nav.getByRole('link', { name: 'Próximo mês' }).getAttribute('href')).toBe('/contas/configuracoes/conferir-fatura?mes=2027-01&cartao=k1')
    expect(nav.getByRole('link', { name: 'Hoje' }).getAttribute('href')).toBe('/contas/configuracoes/conferir-fatura?mes=2027-01&cartao=k1')
  })
  it('tem o caminho para as compras do cartão no mesmo mês', () => {
    montar()
    expect(screen.getByRole('link', { name: /Ver as compras do cartão/ }).getAttribute('href')).toBe('/contas/cartao/k1?mes=2026-12')
  })
})

describe('PainelEscolherCartao', () => {
  it('lista os cartões, cada um leva à conferência dele', () => {
    render(<PainelEscolherCartao cartoes={[{ id: 'k1', nome: 'Nubank' }, { id: 'k2', nome: 'Inter' }]} />)
    expect(screen.getByRole('link', { name: /Nubank/ }).getAttribute('href')).toBe('/contas/configuracoes/conferir-fatura?cartao=k1')
    expect(screen.getByRole('link', { name: /Inter/ }).getAttribute('href')).toBe('/contas/configuracoes/conferir-fatura?cartao=k2')
  })
  it('sem cartão conectado, explica', () => {
    render(<PainelEscolherCartao cartoes={[]} />)
    expect(screen.getByText(/Nenhum cartão conectado/)).toBeTruthy()
  })
})
