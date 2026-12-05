import { afterEach, describe, expect, it, vi } from 'vitest'

const executarRetencao = vi.fn()
vi.mock('@/services/retencao', () => ({ executarRetencao: (...a: unknown[]) => executarRetencao(...a) }))
vi.mock('@/lib/supabase/admin', () => ({ criarClienteAdmin: () => ({}) }))
vi.mock('@/services/retencao-repo', () => ({ criarRetencaoRepo: () => ({}) }))

import { GET } from './route'

const pedido = (auth?: string) => new Request('http://localhost/api/cron/executar-retencao', { headers: auth ? { authorization: auth } : {} })
const contagens = { convites: 1, codigosTablet: 0, cofreLixeira: 0, tarefasConferidas: 0, pedidosDecididos: 0, textoPedidos: 0, provasExclusoes: 0, provasConsentimentos: 0, provasPedidos: 0 }

afterEach(() => {
  vi.unstubAllEnvs()
  executarRetencao.mockReset()
})

describe('GET /api/cron/executar-retencao', () => {
  it('sem CRON_SECRET, recusa (500) e não executa nada', async () => {
    vi.stubEnv('CRON_SECRET', '')
    expect((await GET(pedido('Bearer x'))).status).toBe(500)
    expect(executarRetencao).not.toHaveBeenCalled()
  })
  it('sem cabeçalho ou com segredo errado, 401 e nada executa', async () => {
    vi.stubEnv('CRON_SECRET', 'certo')
    expect((await GET(pedido())).status).toBe(401)
    expect((await GET(pedido('Bearer errado'))).status).toBe(401)
    expect(executarRetencao).not.toHaveBeenCalled()
  })
  it('sem LEV_RETENCAO_APAGAR, só conta (apagar = false)', async () => {
    vi.stubEnv('CRON_SECRET', 'certo')
    vi.stubEnv('LEV_RETENCAO_APAGAR', '')
    executarRetencao.mockResolvedValue({ apagou: false, contagens })
    const r = await GET(pedido('Bearer certo'))
    expect(executarRetencao.mock.calls[0][1]).toBe(false)
    expect(await r.json()).toEqual({ ok: true, apagou: false, total: 1, contagens })
  })
  it('com LEV_RETENCAO_APAGAR=sim, apaga (apagar = true)', async () => {
    vi.stubEnv('CRON_SECRET', 'certo')
    vi.stubEnv('LEV_RETENCAO_APAGAR', 'sim')
    executarRetencao.mockResolvedValue({ apagou: true, contagens })
    await GET(pedido('Bearer certo'))
    expect(executarRetencao.mock.calls[0][1]).toBe(true)
  })
  it('falha no banco devolve 500 sem detalhes', async () => {
    vi.stubEnv('CRON_SECRET', 'certo')
    executarRetencao.mockRejectedValue(new Error('segredo do banco'))
    const r = await GET(pedido('Bearer certo'))
    expect(r.status).toBe(500)
    expect(JSON.stringify(await r.json())).not.toContain('segredo do banco')
  })
})
