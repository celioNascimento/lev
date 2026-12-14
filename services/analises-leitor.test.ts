import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { SupabaseClient } from '@supabase/supabase-js'

const lerContasDoMuse = vi.fn()
const lerAgendaDoMuse = vi.fn()
vi.mock('@/lib/supabase/filtro-espaco', () => ({ comFiltroDeEspaco: (db: unknown) => db }))
vi.mock('./muse-leitores', () => ({ lerContasDoMuse: (...a: unknown[]) => lerContasDoMuse(...a), lerAgendaDoMuse: (...a: unknown[]) => lerAgendaDoMuse(...a) }))
vi.mock('./muse-orcamento-leitores', () => ({
  lerBase: async () => ({
    regras: [],
    grupos: [],
    transacoes: [
      { id: 'a', descricao: 'Mercado', valor: -720, tipo: 'DEBIT', data: '2026-12-05T15:00:00.000Z', categoria: 'Groceries', contaTipo: 'BANK' },
      { id: 'b', descricao: 'Mercado', valor: -600, tipo: 'DEBIT', data: '2026-11-05T15:00:00.000Z', categoria: 'Groceries', contaTipo: 'BANK' },
      { id: 'c', descricao: 'Mercado', valor: -999, tipo: 'DEBIT', data: '2026-11-20T15:00:00.000Z', categoria: 'Groceries', contaTipo: 'BANK' },
    ],
  }),
}))
vi.mock('./home-mes', () => ({ lerCaixaDoMes: async () => ({ sobrou: -10, entrou: 0, saiu: 100, fatura: 0, faturaAberta: false }) }))
vi.mock('./personalizacao-repo', () => ({ listarOrcamentos: async () => ({ Mercado: 800 }) }))
vi.mock('./orcamentos-repo', () => ({ listarOrcamentosSub: async () => ({}) }))

import { lerAnaliseDaCasa } from './analises-leitor'

const admin = {} as SupabaseClient
const ids = { casaId: 'casa-1', userId: 'u-1' }

beforeEach(() => {
  lerContasDoMuse.mockReset().mockResolvedValue([{ nome: 'Luz', valor: 100, vencimento: '2026-12-10', situacao: 'atrasada' }])
  lerAgendaDoMuse.mockReset().mockResolvedValue([{ tipo: 'compromisso', titulo: 'Dentista', dia: '2026-12-15', hora: '09:00' }])
})

describe('lerAnaliseDaCasa', () => {
  it('monta a análise com as leituras do Muse presas à casa e à pessoa da chave', async () => {
    const a = await lerAnaliseDaCasa(admin, { ...ids, hoje: '2026-12-13' })
    expect(lerContasDoMuse).toHaveBeenCalledWith(admin, { casaId: 'casa-1', mes: '2026-12', hoje: '2026-12-13' })
    expect(lerAgendaDoMuse).toHaveBeenCalledWith(admin, { casaId: 'casa-1', userId: 'u-1', hoje: '2026-12-13', dias: 7 })
    expect(a.atencao.map((p) => p.tipo)).toEqual(['sobra', 'conta', 'teto'])
    // Comparativo até o dia 13: a compra de 20/11 fica de fora.
    expect(a.comparativo).toEqual([{ grupo: 'Mercado', atual: 720, anterior: 600, diferenca: 120, variacaoPercentual: 20, subs: [] }])
    expect(a.proximosDias.map((p) => p.titulo)).toEqual(['Dentista'])
  })
  it('lê também o mês seguinte quando a janela de 7 dias atravessa a virada', async () => {
    await lerAnaliseDaCasa(admin, { ...ids, hoje: '2026-12-28' })
    expect(lerContasDoMuse).toHaveBeenCalledTimes(2)
    expect(lerContasDoMuse).toHaveBeenLastCalledWith(admin, { casaId: 'casa-1', mes: '2027-01', hoje: '2026-12-28' })
  })
  it('no meio do mês lê as contas uma vez só', async () => {
    await lerAnaliseDaCasa(admin, { ...ids, hoje: '2026-12-13' })
    expect(lerContasDoMuse).toHaveBeenCalledTimes(1)
  })
})
