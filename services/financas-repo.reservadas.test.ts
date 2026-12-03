import type { SupabaseClient } from '@supabase/supabase-js'
import { describe, expect, it } from 'vitest'
import { GRUPO_EM_PROCESSAMENTO } from '@/lib/financas/categorias'
import { classificar } from '@/lib/financas/classificar'
import { textoNeutro } from '@/lib/financas/reservada'
import { listarContas, listarTransacoes } from './financas-repo'

type Reservada = { id: string; conta_id: string; valor: number; tipo: 'DEBIT' | 'CREDIT'; data: string; parcela_atual: number | null; parcela_total: number | null; moeda: string | null; fatura_mes_previsto: string | null; manual: boolean }

const reservada = (o: Partial<Reservada> = {}): Reservada => ({ id: 'r1', conta_id: 'c1', valor: -30, tipo: 'DEBIT', data: '2026-12-10T12:00:00-03:00', parcela_atual: null, parcela_total: null, moeda: null, fatura_mes_previsto: null, manual: false, ...o })

// Cliente falso: `rpc` devolve as reservadas; `from` devolve linhas por tabela (o que não foi combinado vem vazio).
function cliente(reservadas: Reservada[], tabelas: Record<string, unknown[]>): SupabaseClient {
  return {
    rpc: async () => ({ data: reservadas, error: null }),
    from: (tabela: string) => {
      const resultado = { data: tabelas[tabela] ?? [], error: null }
      const cadeia: object = new Proxy({}, { get: (_, p) => (p === 'then' ? (ok: (v: unknown) => unknown) => Promise.resolve(resultado).then(ok) : () => cadeia) })
      return cadeia
    },
  } as unknown as SupabaseClient
}

const normal = { id: 'n1', casa_id: 'familia', conta_id: 'c1', descricao: 'Compra no débito|Mercado', valor: -80, tipo: 'DEBIT', data: '2026-12-09T12:00:00-03:00', categoria: null, parcela_atual: null, parcela_total: null, fatura_mes_previsto: null, manual: false, moeda: null, contas_bancarias: { tipo: 'BANK' } }

describe('listarTransacoes: lançamentos reservados (presente oculto)', () => {
  it('entram na lista com texto neutro, sem categoria, marcados como reservados e contando como gasto', async () => {
    const r = await listarTransacoes(cliente([reservada()], { transacoes_bancarias: [normal], contas_bancarias: [{ id: 'c1', tipo: 'BANK' }] }), '2026-12-01T00:00:00Z')
    const res = r.find((t) => t.id === 'r1')
    expect(res).toMatchObject({ reservada: true, valor: -30, categoria: null, contaId: 'c1', contaTipo: 'BANK' })
    expect(res?.descricao).toBe(textoNeutro('r1'))
    expect(classificar(res!).grupo).toBe(GRUPO_EM_PROCESSAMENTO)
    expect(r.find((t) => t.id === 'n1')?.reservada).toBeUndefined()
  })

  it('só valem as de contas do espaço atual (a função do banco não filtra por espaço)', async () => {
    const r = await listarTransacoes(cliente([reservada(), reservada({ id: 'r2', conta_id: 'c-de-outro-espaco' })], { transacoes_bancarias: [], contas_bancarias: [{ id: 'c1', tipo: 'BANK' }] }), '2026-12-01T00:00:00Z')
    expect(r.map((t) => t.id)).toEqual(['r1'])
  })

  it('no extrato de uma conta, só as dela', async () => {
    const duas = [reservada(), reservada({ id: 'r2', conta_id: 'c2' })]
    const r = await listarTransacoes(cliente(duas, { transacoes_bancarias: [], contas_bancarias: [{ id: 'c1', tipo: 'BANK' }, { id: 'c2', tipo: 'BANK' }] }), '2026-12-01T00:00:00Z', 'c2')
    expect(r.map((t) => t.id)).toEqual(['r2'])
  })

  it('compra no cartão reservada usa o tipo da conta (valor positivo vira gasto)', async () => {
    const r = await listarTransacoes(cliente([reservada({ id: 'r3', conta_id: 'cartao', valor: 300, tipo: 'CREDIT' })], { transacoes_bancarias: [], contas_bancarias: [{ id: 'cartao', tipo: 'CREDIT' }] }), '2026-12-01T00:00:00Z')
    expect(classificar(r[0])).toMatchObject({ natureza: 'gasto', fluxo: -300 })
  })

  it('sem reservadas, nada muda', async () => {
    const r = await listarTransacoes(cliente([], { transacoes_bancarias: [normal] }), '2026-12-01T00:00:00Z')
    expect(r.map((t) => t.id)).toEqual(['n1'])
  })

  it('"inteiras" (extrato, conferência) também traz as reservadas, sem dividir', async () => {
    const r = await listarTransacoes(cliente([reservada()], { transacoes_bancarias: [], contas_bancarias: [{ id: 'c1', tipo: 'BANK' }] }), '2026-12-01T00:00:00Z', undefined, { inteiras: true })
    expect(r).toHaveLength(1)
    expect(r[0].reservada).toBe(true)
  })
})

describe('listarContas: saldo de conta manual com lançamento reservado', () => {
  const contaManual = { id: 'c1', nome: 'Dinheiro', final_numero: null, saldo: 100, atualizada_em: '2026-12-01T00:00:00Z', manual: true }

  it('soma o valor reservado ao saldo (saldo inicial 100, um lançamento visível -10 e um reservado -30 = 60)', async () => {
    const r = await listarContas(cliente([reservada({ manual: true })], { contas_bancarias: [contaManual], transacoes_bancarias: [{ conta_id: 'c1', valor: -10 }] }))
    expect(r[0].saldo).toBe(60)
  })

  it('reservada de conta que não é manual ou não é do espaço não mexe no saldo', async () => {
    const r = await listarContas(cliente([reservada({ conta_id: 'c-de-outro-espaco' })], { contas_bancarias: [contaManual], transacoes_bancarias: [{ conta_id: 'c1', valor: -10 }] }))
    expect(r[0].saldo).toBe(90)
  })

  it('conta do banco (não manual) usa o saldo que o banco informou, sem somar reservadas', async () => {
    const doBanco = { ...contaManual, id: 'cb', manual: false, saldo: 500 }
    const r = await listarContas(cliente([reservada({ conta_id: 'cb' })], { contas_bancarias: [doBanco] }))
    expect(r[0].saldo).toBe(500)
  })
})
