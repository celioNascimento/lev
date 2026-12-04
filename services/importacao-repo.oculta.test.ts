import type { SupabaseClient } from '@supabase/supabase-js'
import { describe, expect, it } from 'vitest'
import { separarNovas } from '@/lib/financas/importar/duplicadas'
import { criarImportacaoRepo } from './importacao-repo'

// Importação e presente oculto: o lançamento escondido de quem importa não pode nascer de novo como cópia visível.

type Reservada = { id: string; conta_id: string; valor: number; tipo: 'DEBIT' | 'CREDIT'; data: string; parcela_atual: number | null; parcela_total: number | null; moeda: string | null; fatura_mes_previsto: string | null; manual: boolean }
const reservada = (o: Partial<Reservada> = {}): Reservada => ({ id: 'r1', conta_id: 'c1', valor: -300, tipo: 'DEBIT', data: '2026-12-10T12:00:00-03:00', parcela_atual: null, parcela_total: null, moeda: null, fatura_mes_previsto: null, manual: false, ...o })

function cliente(visiveis: unknown[], reservadas: Reservada[] | { codigo: string }): SupabaseClient {
  return {
    rpc: async () => (Array.isArray(reservadas) ? { data: reservadas, error: null } : { data: null, error: { code: reservadas.codigo, message: 'x' } }),
    from: () => {
      const cadeia: object = new Proxy({}, { get: (_, p) => (p === 'then' ? (ok: (v: unknown) => unknown) => Promise.resolve({ data: visiveis, error: null }).then(ok) : () => cadeia) })
      return cadeia
    },
  } as unknown as SupabaseClient
}
const repo = (c: SupabaseClient) => criarImportacaoRepo(c, c)

describe('importação: lançamentos escondidos de quem importa', () => {
  it('entram entre os existentes da conta (valor e dia), sem identificador do banco', async () => {
    const r = await repo(cliente([{ data: '2026-12-09T12:00:00-03:00', valor: -80, id_externo: 'abc' }], [reservada()])).existentes('c1')
    expect(r).toEqual([
      { data: '2026-12-09', valor: -80, idExterno: 'abc' },
      { data: '2026-12-10', valor: -300, idExterno: null },
    ])
  })
  it('só as da conta que está sendo importada', async () => {
    const r = await repo(cliente([], [reservada(), reservada({ id: 'r2', conta_id: 'outra', valor: -9 })])).existentes('c1')
    expect(r.map((e) => e.valor)).toEqual([-300])
  })
  it('a linha do arquivo que bate com a escondida conta como "já existia"', async () => {
    const existentes = await repo(cliente([], [reservada()])).existentes('c1')
    const linha = { descricao: 'Joalheria', valor: -300, data: '2026-12-10', categoria: null, idExterno: null, renda: false }
    const { novas, repetidas } = separarNovas([linha as never, { ...linha, valor: -50 } as never], existentes)
    expect(repetidas).toHaveLength(1)
    expect(novas.map((l) => l.valor)).toEqual([-50])
  })
  it('duas compras iguais no mesmo dia: a escondida cobre só uma delas', async () => {
    const existentes = await repo(cliente([], [reservada()])).existentes('c1')
    const linha = { descricao: 'Joalheria', valor: -300, data: '2026-12-10', categoria: null, idExterno: null, renda: false } as never
    const { novas, repetidas } = separarNovas([linha, linha], existentes)
    expect(repetidas).toHaveLength(1)
    expect(novas).toHaveLength(1)
  })
  it('banco sem a função (migration não aplicada): segue só com o que a pessoa vê', async () => {
    const r = await repo(cliente([{ data: '2026-12-09T12:00:00-03:00', valor: -80, id_externo: null }], { codigo: '42883' })).existentes('c1')
    expect(r).toHaveLength(1)
  })
})
