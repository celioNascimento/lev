import { render, screen } from '@testing-library/react'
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
const faturas = [{ mes: '2026-11', valor: 2587.67, status: 'paga' as const }, { mes: '2026-12', valor: 3402.86, status: 'fechada' as const }]

describe('PainelConferirFatura', () => {
  const montar = () => render(<PainelConferirFatura cartaoId="k1" nome="Nubank" conferencia={conf} digitada={{ total: 3402.86, fechamento: null, vencimento: null }} sugestaoPluggy={null} faturas={faturas} />)

  it('tela própria: título, cartão, voltar para Configurações e o card já aberto', () => {
    montar()
    expect(screen.getByRole('heading', { name: 'Conferir fatura com o app' })).toBeTruthy()
    expect(screen.getByText('Nubank')).toBeTruthy()
    expect(screen.getByRole('link', { name: /Configurações/ }).getAttribute('href')).toBe('/contas/configuracoes')
    const d = document.getElementById('conferir') as HTMLDetailsElement
    expect(d.open).toBe(true)
    expect(screen.getByText('Compras lidas pelo Lev')).toBeTruthy()
  })
  it('a faixa troca o mês mantendo o cartão', () => {
    montar()
    expect(screen.getByRole('link', { name: /novembro/ }).getAttribute('href')).toBe('/contas/configuracoes/conferir-fatura?cartao=k1&mes=2026-11')
    expect(screen.getByRole('link', { name: /dezembro/ }).getAttribute('aria-current')).toBe('page')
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
