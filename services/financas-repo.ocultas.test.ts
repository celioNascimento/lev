import type { SupabaseClient } from '@supabase/supabase-js'
import { describe, expect, it } from 'vitest'
import { listarTransacoes } from './financas-repo'
import { ocultasDaPessoaEntre } from './ocultacoes-repo'

// `from` devolve as linhas combinadas por tabela; o resto vem vazio.
function cliente(tabelas: Record<string, unknown[]>): SupabaseClient {
  return {
    rpc: async () => ({ data: [], error: null }),
    from: (tabela: string) => {
      const resultado = { data: tabelas[tabela] ?? [], error: null }
      const cadeia: object = new Proxy({}, { get: (_, p) => (p === 'then' ? (ok: (v: unknown) => unknown) => Promise.resolve(resultado).then(ok) : () => cadeia) })
      return cadeia
    },
  } as unknown as SupabaseClient
}

const linha = (id: string, oculta_id: string | null) => ({ id, casa_id: 'familia', conta_id: 'c1', descricao: 'Joalheria', valor: -300, tipo: 'DEBIT', data: '2026-12-09T12:00:00-03:00', categoria: null, parcela_atual: null, parcela_total: null, fatura_mes_previsto: null, manual: false, moeda: null, oculta_id, contas_bancarias: { tipo: 'BANK' } })
const futuro = '2999-01-01'

describe('listarTransacoes: selo de quem escondeu', () => {
  it('marca ocultaAte só quando a ocultação é da pessoa e ainda vale', async () => {
    const r = await listarTransacoes(cliente({ transacoes_bancarias: [linha('a', 'o1'), linha('b', null), linha('c', 'o-vencida')], ocultacoes_transacao: [{ id: 'o1', ate: futuro }] }), '2026-12-01T00:00:00Z')
    expect(r.find((t) => t.id === 'a')?.ocultaAte).toBe(futuro)
    expect(r.find((t) => t.id === 'b')?.ocultaAte).toBeUndefined()
    expect(r.find((t) => t.id === 'c')?.ocultaAte).toBeUndefined()
  })
})

describe('ocultasDaPessoaEntre', () => {
  it('devolve só as compras com ocultação ativa da pessoa', async () => {
    const db = cliente({ transacoes_bancarias: [{ id: 'a', oculta_id: 'o1' }, { id: 'b', oculta_id: null }, { id: 'c', oculta_id: 'o-vencida' }], ocultacoes_transacao: [{ id: 'o1', ate: futuro }] })
    expect(await ocultasDaPessoaEntre(db, ['a', 'b', 'c'])).toEqual(['a'])
  })
  it('sem ids, nem consulta', async () => { expect(await ocultasDaPessoaEntre(cliente({}), [])).toEqual([]) })
})
