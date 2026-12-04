import { render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { PainelMes } from './PainelMes'
import { montarPainel } from '@/lib/financas/painel'
import { resumoCaixa } from '@/lib/financas/caixa'
import { resumoDeRenda } from '@/lib/financas/renda'
import type { TransacaoBruta } from '@/lib/financas/tipos'

vi.mock('next/navigation', () => ({ useRouter: () => ({ refresh: () => {} }) }))
vi.mock('@/app/contas/acoes', () => ({ dividirLancamentoAcao: vi.fn(), abrirOcultacaoAcao: vi.fn(), ocultarLancamentoAcao: vi.fn(), mostrarLancamentoAcao: vi.fn(), desfazerDivisaoAcao: vi.fn(), lerDivisaoAcao: vi.fn(), corrigirCategoriaAcao: vi.fn(), contarSemelhantesAcao: vi.fn(), salvarNotaAcao: vi.fn(), escolherMesFaturaAcao: vi.fn() }))

const tx = (o: Partial<TransacaoBruta>): TransacaoBruta => ({ id: Math.random().toString(), descricao: 'X', valor: -10, tipo: 'DEBIT', data: '2026-11-05T15:00:00Z', categoria: 'Groceries', contaTipo: 'BANK', ...o })
const CFG = { fechamento: null, vencimento: 7 }

describe('PainelMes: fatia "Em processamento"', () => {
  const dados = [
    tx({ valor: -250 }),
    tx({ descricao: 'Sincronizando…', valor: -900, categoria: null, reservada: true }),
    tx({ descricao: 'Pix recebido', valor: 400, tipo: 'CREDIT', categoria: 'Transfers' }),
    tx({ descricao: 'Processando', valor: 700, tipo: 'CREDIT', categoria: null, reservada: true }),
  ]
  const monta = () => render(<PainelMes painel={montarPainel(dados, '2026-11')} caixa={resumoCaixa(dados, '2026-11', '2026-11-28', CFG, null)} cartoes={[]} mes="2026-11" mesAtual="2026-11" renda={resumoDeRenda(dados, '2026-11')} />)

  it('aparece nos gastos e nas entradas, sem link para abrir categoria, e as outras categorias seguem com link', () => {
    monta()
    expect(screen.getAllByText('Em processamento')).toHaveLength(2) // uma em gastos, outra em entradas
    expect(screen.queryByRole('link', { name: /Ver os gastos de Em processamento/ })).toBeNull()
    expect(screen.queryByRole('link', { name: /Ver as entradas de Em processamento/ })).toBeNull()
    expect(screen.getByRole('link', { name: 'Ver os gastos de Mercado' })).toBeTruthy()
  })
  it('o valor da fatia entra na lista', () => {
    monta()
    expect(screen.getAllByText(/900,00/).length).toBeGreaterThan(0)
    expect(screen.getAllByText(/700,00/).length).toBeGreaterThan(0)
  })
})
