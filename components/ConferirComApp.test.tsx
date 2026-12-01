import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'

vi.mock('next/navigation', () => ({ useRouter: () => ({ refresh: () => {} }) }))
vi.mock('@/app/contas/acoes', () => ({ salvarFaturaMesAcao: vi.fn(), apagarFaturaMesAcao: vi.fn(), colocarCompraNaFaturaAcao: vi.fn(), voltarCompraAoPadraoAcao: vi.fn() }))

import type { ConferenciaFatura } from '@/lib/financas/fatura-exata'
import { ConferirComApp } from './ConferirComApp'

const item = (o: Partial<{ id: string; dia: string; descricao: string; valor: number; mesFatura: string; fechaDiferenca: boolean }> = {}) => ({ id: 'c1', mesFatura: '2026-12', dia: '2026-11-20', descricao: 'LOJA X', valor: 100, ajustada: false, fechaDiferenca: false, ...o })
const base: ConferenciaFatura = {
  mes: '2026-12', totalApp: 3402.86, fechamento: '2026-11-30', vencimento: '2026-12-07', soma: 2713.33, diferenca: 689.53,
  situacao: 'falta', status: 'aberta', compras: [item()], vizinhas: [item({ id: 'v1', dia: '2026-12-01', descricao: 'PERTO', valor: 689.53, fechaDiferenca: true })],
}
const montar = (c: ConferenciaFatura) => {
  const { container } = render(<ConferirComApp conferencia={c} contaId="c" digitada={null} sugestaoPluggy={null} />)
  return container.querySelector('details#conferir') as HTMLDetailsElement
}

describe('ConferirComApp', () => {
  it('é um card só dele, com título e o resumo na linha', () => {
    montar(base)
    expect(screen.getByRole('region', { name: 'Conferir com o app do cartão' })).toBeTruthy()
    expect(screen.getByRole('heading', { name: 'Conferir com o app do cartão' })).toBeTruthy()
    expect(screen.getByText(/Faltam.*689,53/)).toBeTruthy()
  })
  it('resumo para cada situação', () => {
    const { unmount } = render(<ConferirComApp conferencia={{ ...base, situacao: 'confere', diferenca: 0 }} contaId="c" digitada={null} sugestaoPluggy={null} />)
    expect(screen.getByText('Confere')).toBeTruthy()
    unmount()
    const r2 = render(<ConferirComApp conferencia={{ ...base, situacao: 'sobra', diferenca: -50 }} contaId="c" digitada={null} sugestaoPluggy={null} />)
    expect(screen.getByText(/Sobram.*50,00/)).toBeTruthy()
    r2.unmount()
    render(<ConferirComApp conferencia={{ ...base, situacao: 'sem_total', diferenca: null, totalApp: null }} contaId="c" digitada={null} sugestaoPluggy={null} />)
    expect(screen.getByText('Sem o total do app')).toBeTruthy()
  })
  it('abre sozinho quando falta ou sobra; fechado quando confere', () => {
    expect(montar(base).open).toBe(true)
  })
  it('fechado quando confere, e abre ao tocar no título', async () => {
    const d = montar({ ...base, situacao: 'confere', diferenca: 0, soma: 3402.86 })
    expect(d.open).toBe(false)
    await userEvent.click(screen.getByRole('heading', { name: 'Conferir com o app do cartão' }))
    expect(d.open).toBe(true)
  })
  it('por dentro: compras lidas, formulário do total e as compras perto do fechamento', () => {
    montar(base)
    expect(screen.getByText('Compras lidas pelo Lev')).toBeTruthy()
    expect(screen.getByText('Fecha a diferença')).toBeTruthy()
    expect(screen.getByText(/PERTO/)).toBeTruthy()
  })
})
