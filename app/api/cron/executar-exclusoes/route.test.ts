import { afterEach, describe, expect, it, vi } from 'vitest'

const executarVencidas = vi.fn()
vi.mock('@/services/exclusao-conta-executar', () => ({ executarVencidas: (...a: unknown[]) => executarVencidas(...a) }))
vi.mock('@/lib/supabase/admin', () => ({ criarClienteAdmin: () => ({}) }))
vi.mock('@/services/exclusao-conta-repo', () => ({ criarExclusaoRepo: () => ({}) }))

import { GET } from './route'

const pedido = (auth?: string) => new Request('http://localhost/api/cron/executar-exclusoes', { headers: auth ? { authorization: auth } : {} })

afterEach(() => {
  vi.unstubAllEnvs()
  executarVencidas.mockReset()
})

describe('GET /api/cron/executar-exclusoes', () => {
  it('sem CRON_SECRET configurado, recusa tudo (500) e não executa nada', async () => {
    vi.stubEnv('CRON_SECRET', '')
    expect((await GET(pedido('Bearer qualquer'))).status).toBe(500)
    expect(executarVencidas).not.toHaveBeenCalled()
  })
  it('sem cabeçalho ou com segredo errado, devolve 401 e não executa nada', async () => {
    vi.stubEnv('CRON_SECRET', 'segredo-certo')
    expect((await GET(pedido())).status).toBe(401)
    expect((await GET(pedido('Bearer errado'))).status).toBe(401)
    expect(executarVencidas).not.toHaveBeenCalled()
  })
  it('com o segredo certo, executa as vencidas e devolve o resumo', async () => {
    vi.stubEnv('CRON_SECRET', 'segredo-certo')
    executarVencidas.mockResolvedValue({ vencidas: 1, concluidas: 1, falhas: 0, itensPendentes: 0 })
    const r = await GET(pedido('Bearer segredo-certo'))
    expect(r.status).toBe(200)
    expect(await r.json()).toEqual({ ok: true, vencidas: 1, concluidas: 1, falhas: 0, itensPendentes: 0 })
  })
  it('com falha em algum pedido, devolve 500 (o agendador mostra o erro)', async () => {
    vi.stubEnv('CRON_SECRET', 'segredo-certo')
    executarVencidas.mockResolvedValue({ vencidas: 2, concluidas: 1, falhas: 1, itensPendentes: 0 })
    expect((await GET(pedido('Bearer segredo-certo'))).status).toBe(500)
  })
})
