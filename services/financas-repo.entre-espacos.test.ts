import type { SupabaseClient } from '@supabase/supabase-js'
import { describe, expect, it } from 'vitest'
import { CATEGORIA_TRANSFERENCIA_PROPRIA } from '@/lib/financas/categorias'
import { listarTransacoes } from './financas-repo'

type Linha = { id: string; casa_id: string; descricao: string; valor: number; data: string }

// Cliente falso: toda consulta auxiliar volta vazia; só as movimentações trazem linhas.
function clienteComMovimentacoes(linhas: Linha[]): SupabaseClient {
  const completas = linhas.map((l) => ({ conta_id: `conta-${l.casa_id}`, tipo: l.valor < 0 ? 'DEBIT' : 'CREDIT', categoria: null, parcela_atual: null, parcela_total: null, fatura_mes_previsto: null, manual: false, moeda: null, contas_bancarias: { tipo: 'BANK' }, ...l }))
  return {
    rpc: async () => ({ data: [], error: null }),
    from: (tabela: string) => {
      const resultado = { data: tabela === 'transacoes_bancarias' ? completas : [], error: null }
      // Qualquer método da cadeia (select, gte, order, limit, eq...) devolve o mesmo objeto; esperar por ele entrega o resultado.
      const cadeia: object = new Proxy(
        {},
        { get: (_, p) => (p === 'then' ? (ok: (v: unknown) => unknown) => Promise.resolve(resultado).then(ok) : () => cadeia) },
      )
      return cadeia
    },
  } as unknown as SupabaseClient
}

const saida: Linha = { id: 'saida', casa_id: 'pessoal', descricao: 'Transferência enviada pelo Pix|Célio N', valor: -500, data: '2026-12-10T12:00:00-03:00' }
const entrada: Linha = { id: 'entrada', casa_id: 'familia', descricao: 'Transferência recebida pelo Pix|Célio N', valor: 500, data: '2026-12-10T12:05:00-03:00' }
const mercado: Linha = { id: 'mercado', casa_id: 'familia', descricao: 'Compra no débito|Mercado', valor: -80, data: '2026-12-09T12:00:00-03:00' }

describe('listarTransacoes: transferência entre espaços', () => {
  it('com dados dos dois espaços ("Tudo"), os dois lados viram "entre contas suas"', async () => {
    const r = await listarTransacoes(clienteComMovimentacoes([saida, entrada, mercado]), '2026-12-01T00:00:00Z')
    const por = Object.fromEntries(r.map((t) => [t.id, t]))
    expect(por.saida.interna).toBe('marca')
    expect(por.saida.categoria).toBe(CATEGORIA_TRANSFERENCIA_PROPRIA)
    expect(por.entrada.interna).toBe('marca')
    expect(por.entrada.categoria).toBe(CATEGORIA_TRANSFERENCIA_PROPRIA)
    expect(por.mercado.interna).toBeNull()
  })

  it('com dados de um espaço só (Meu ou Família isolados), nada muda: a transferência é um movimento normal', async () => {
    const r = await listarTransacoes(clienteComMovimentacoes([saida, mercado]), '2026-12-01T00:00:00Z')
    expect(r.every((t) => !t.interna)).toBe(true)
    expect(r.find((t) => t.id === 'saida')?.categoria).not.toBe(CATEGORIA_TRANSFERENCIA_PROPRIA)
  })
})
