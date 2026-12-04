import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { SupabaseClient } from '@supabase/supabase-js'
import type { TransacaoBruta } from '@/lib/financas/tipos'

const listarTransacoes = vi.fn()
vi.mock('@/services/financas-repo', () => ({ listarTransacoes: (...a: unknown[]) => listarTransacoes(...a) }))
vi.mock('@/lib/financas/periodo', async (original) => ({
  ...(await original<typeof import('@/lib/financas/periodo')>()),
  mesDeHoje: () => '2026-12',
  diaDeHoje: () => '2026-12-04',
}))

import { inicioBusca } from '@/lib/financas/periodo'
import { alertasDeConferencia } from './conferencia'

const db = {} as SupabaseClient
const compra = (id: string, extra: Partial<TransacaoBruta> = {}): TransacaoBruta =>
  ({ id, descricao: 'Viacampo', valor: 50, tipo: 'DEBIT', data: '2026-12-01T15:00:00.000Z', contaTipo: 'CREDIT', ...extra }) as TransacaoBruta

describe('alertasDeConferencia', () => {
  beforeEach(() => listarTransacoes.mockReset())

  it('lê desde 3 meses antes do mês atual e devolve os alertas da regra pura', async () => {
    listarTransacoes.mockResolvedValue([compra('a', { valor: 0 })])
    const alertas = await alertasDeConferencia(db)
    expect(listarTransacoes).toHaveBeenCalledTimes(1)
    expect(listarTransacoes.mock.calls[0][1]).toBe(inicioBusca('2026-09')) // 3 meses antes de dezembro
    expect(alertas.some((a) => a.tipo === 'valor_zero')).toBe(true)
  })
  it('sem lançamentos estranhos, não devolve alerta', async () => {
    listarTransacoes.mockResolvedValue([])
    expect(await alertasDeConferencia(db)).toEqual([])
  })
})
