import type { SupabaseClient } from '@supabase/supabase-js'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { deslocarMes, inicioBusca } from '@/lib/financas/periodo'

const cartoes = vi.fn()
const config = vi.fn()
const digitadas = vi.fn()
const pagas = vi.fn()
const transacoes = vi.fn()
const categorias = vi.fn()
vi.mock('@/services/financas-repo', () => ({
  listarCartoes: (...a: unknown[]) => cartoes(...a),
  listarFaturasMes: (...a: unknown[]) => digitadas(...a),
  listarFaturasPagas: (...a: unknown[]) => pagas(...a),
  listarTransacoes: (...a: unknown[]) => transacoes(...a),
}))
vi.mock('@/services/personalizacao-repo', () => ({ listarConfigCartao: (...a: unknown[]) => config(...a), carregarCategorias: (...a: unknown[]) => categorias(...a) }))

import { lerCaixaDoMes } from './home-mes'

const db = {} as SupabaseClient

beforeEach(() => {
  cartoes.mockReset().mockResolvedValue([])
  config.mockReset().mockResolvedValue(null)
  digitadas.mockReset().mockResolvedValue([])
  pagas.mockReset().mockResolvedValue([])
  transacoes.mockReset().mockResolvedValue([])
  categorias.mockReset().mockResolvedValue({ regras: [], grupos: [] })
})

describe('lerCaixaDoMes', () => {
  it('sem movimento nem cartão: o mês zerado, no mês pedido', async () => {
    const r = await lerCaixaDoMes(db, '2026-12', '2026-12-06')
    expect(r).toMatchObject({ mes: '2026-12', entrou: 0, saiu: 0, fatura: 0, sobrou: 0 })
  })

  it('lê as transações dos 3 meses antes do mês pedido, como a aba Mês, com o cliente já filtrado pelo espaço', async () => {
    await lerCaixaDoMes(db, '2026-12', '2026-12-06')
    expect(transacoes).toHaveBeenCalledWith(db, inicioBusca(deslocarMes('2026-12', -3)))
    for (const f of [cartoes, config, digitadas, pagas, categorias]) expect(f).toHaveBeenCalledWith(db)
  })

  it('falha em qualquer leitura sobe o erro (quem chama protege o cartão)', async () => {
    transacoes.mockRejectedValue(new Error('banco caiu'))
    await expect(lerCaixaDoMes(db, '2026-12', '2026-12-06')).rejects.toThrow('banco caiu')
  })
})
