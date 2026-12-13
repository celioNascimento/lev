import type { SupabaseClient } from '@supabase/supabase-js'
import { describe, expect, it } from 'vitest'
import { criarGastosProximosRepo } from './muse-gastos-repo'

type Resposta = { data?: unknown; error?: { message: string } | null }

function clienteFalso(r: Resposta) {
  const chamadas: { tabela: string; metodo: string; args: unknown[] }[] = []
  const db = {
    from: (tabela: string) => {
      const cadeia: object = new Proxy({}, {
        get: (_, metodo: string) => {
          if (metodo === 'then') return (res: (v: unknown) => unknown) => res({ data: r.data ?? null, error: r.error ?? null })
          return (...args: unknown[]) => { chamadas.push({ tabela, metodo, args }); return cadeia }
        },
      })
      return cadeia
    },
  } as unknown as SupabaseClient
  return { db, chamadas }
}

const linha = (valor: number | string, data: string, tipo: 'BANK' | 'CREDIT' = 'BANK') => ({ valor, data, contas_bancarias: { tipo } })

describe('criarGastosProximosRepo', () => {
  it('lê só da casa pedida, com o cliente do usuário, numa janela de datas', async () => {
    const { db, chamadas } = clienteFalso({ data: [] })
    await criarGastosProximosRepo(db).proximos('casa-1', '2026-12-08', '2026-12-14')
    expect(chamadas).toEqual(expect.arrayContaining([
      { tabela: 'transacoes_bancarias', metodo: 'eq', args: ['casa_id', 'casa-1'] },
      { tabela: 'transacoes_bancarias', metodo: 'gte', args: ['data', '2026-12-08T00:00:00-04:00'] },
      { tabela: 'transacoes_bancarias', metodo: 'lte', args: ['data', '2026-12-14T23:59:59-02:00'] },
    ]))
  })
  it('só devolve gasto de verdade: saída de conta corrente (negativa) e compra de cartão (positiva)', async () => {
    const { db } = clienteFalso({
      data: [
        linha(-42.9, '2026-12-11T15:00:00Z'),
        linha(42.9, '2026-12-11T15:00:00Z', 'CREDIT'),
        linha(42.9, '2026-12-11T15:00:00Z'), // entrada na conta corrente
        linha(-42.9, '2026-12-11T15:00:00Z', 'CREDIT'), // estorno no cartão
        linha('-10.00', '2026-12-10T15:00:00Z'),
      ],
    })
    expect(await criarGastosProximosRepo(db).proximos('casa-1', '2026-12-08', '2026-12-14')).toEqual([
      { valor: -42.9, dia: '2026-12-11' },
      { valor: 42.9, dia: '2026-12-11' },
      { valor: -10, dia: '2026-12-10' },
    ])
  })
  it('o dia é o de São Paulo e a margem de fuso fica de fora da janela', async () => {
    const { db } = clienteFalso({ data: [linha(-5, '2026-12-12T01:30:00Z'), linha(-5, '2026-12-15T02:00:00Z'), linha(-5, '2026-12-08T02:00:00Z')] })
    // 01:30Z do dia 12 ainda é dia 11 em São Paulo; 02:00Z do dia 15 é dia 14; 02:00Z do dia 8 é dia 7 (fora).
    expect(await criarGastosProximosRepo(db).proximos('casa-1', '2026-12-08', '2026-12-14')).toEqual([{ valor: -5, dia: '2026-12-11' }, { valor: -5, dia: '2026-12-14' }])
  })
  it('linha sem conta ou com valor ilegível é ignorada; erro do banco sobe', async () => {
    const { db } = clienteFalso({ data: [{ valor: -3, data: '2026-12-11T15:00:00Z', contas_bancarias: null }, linha('abc', '2026-12-11T15:00:00Z')] })
    expect(await criarGastosProximosRepo(db).proximos('casa-1', '2026-12-08', '2026-12-14')).toEqual([])
    await expect(criarGastosProximosRepo(clienteFalso({ error: { message: 'banco fora' } }).db).proximos('casa-1', '2026-12-08', '2026-12-14')).rejects.toThrow('banco fora')
  })
})
