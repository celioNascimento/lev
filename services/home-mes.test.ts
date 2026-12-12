import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { TransacaoBruta } from '@/lib/financas/tipos'

const listarTransacoes = vi.fn()
vi.mock('@/services/financas-repo', () => ({
  listarCartoes: async () => [],
  listarFaturasMes: async () => [],
  listarFaturasPagas: async () => [],
  listarTransacoes: (...a: unknown[]) => listarTransacoes(...a),
}))
vi.mock('@/services/personalizacao-repo', () => ({
  carregarCategorias: async () => ({ regras: [] }),
  listarConfigCartao: async () => null,
}))

import { lerCaixaDoMes } from './home-mes'
import { semPresenteOculto } from '@/lib/muse/exclusoes'

const t = (id: string, valor: number, extra: Partial<TransacaoBruta> = {}): TransacaoBruta => ({ id, descricao: id, valor, tipo: valor < 0 ? 'DEBIT' : 'CREDIT', data: '2026-12-05T12:00:00-03:00', categoria: null, contaTipo: 'BANK', ...extra })

describe('lerCaixaDoMes com filtro (Muse)', () => {
  beforeEach(() => listarTransacoes.mockReset())
  const linhas = [t('salario', 10000), t('mercado', -300), t('presente-para-ele', -700, { reservada: true }), t('presente-dele', -450, { ocultaAte: '2026-12-25' })]

  it('sem filtro, tudo entra (comportamento do app não muda)', async () => {
    listarTransacoes.mockResolvedValue(linhas)
    const r = await lerCaixaDoMes({} as never, '2026-12', '2026-12-12')
    expect(r.saiu).toBe(1450)
  })
  it('com o filtro do Muse, nenhum presente oculto entra na conta, dos dois lados', async () => {
    listarTransacoes.mockResolvedValue(linhas)
    const r = await lerCaixaDoMes({} as never, '2026-12', '2026-12-12', semPresenteOculto)
    expect(r.saiu).toBe(300)
    expect(r.sobrou).toBe(r.entrou - 300)
  })
})
