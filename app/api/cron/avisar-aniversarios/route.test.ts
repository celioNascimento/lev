import { afterEach, describe, expect, it, vi } from 'vitest'

const enviar = vi.fn()
vi.mock('@/services/aniversarios-avisos', () => ({ enviarAvisosDeAniversarios: (...a: unknown[]) => enviar(...a) }))
const pedirWidgets = vi.fn()
vi.mock('@/services/widget-push', () => ({ pedirAtualizacaoDosWidgets: (...a: unknown[]) => pedirWidgets(...a) }))
vi.mock('@/lib/supabase/admin', () => ({ criarClienteAdmin: () => ({}) }))
vi.mock('@/services/aniversarios-avisos-repo', () => ({ criarAniversariosAvisosRepo: () => ({}) }))
vi.mock('@/services/quadro-avisos-repo', () => ({ criarAvisadorDoServidor: () => async () => {} }))

import { GET } from './route'

const pedido = (auth?: string) => new Request('http://localhost/api/cron/avisar-aniversarios', { headers: auth ? { authorization: auth } : {} })

afterEach(() => {
  vi.unstubAllEnvs()
  enviar.mockReset()
  pedirWidgets.mockReset().mockResolvedValue({ enviados: 0, expirados: 0, falhas: 0 })
})

describe('GET /api/cron/avisar-aniversarios', () => {
  it('sem CRON_SECRET configurado, recusa tudo (500)', async () => {
    vi.stubEnv('CRON_SECRET', '')
    expect((await GET(pedido('Bearer qualquer'))).status).toBe(500)
    expect(enviar).not.toHaveBeenCalled()
  })

  it('sem cabeçalho ou com segredo errado, devolve 401', async () => {
    vi.stubEnv('CRON_SECRET', 'segredo-certo')
    expect((await GET(pedido())).status).toBe(401)
    expect((await GET(pedido('Bearer errado'))).status).toBe(401)
    expect(enviar).not.toHaveBeenCalled()
  })

  it('com o segredo certo, roda e devolve só contagens', async () => {
    vi.stubEnv('CRON_SECRET', 'segredo-certo')
    enviar.mockResolvedValue({ casas: 1, avisos: 2 })
    const r = await GET(pedido('Bearer segredo-certo'))
    expect(r.status).toBe(200)
    expect(await r.json()).toEqual({ ok: true, casas: 1, avisos: 2 })
  })

  it('depois do aviso, pede a releitura dos widgets', async () => {
    vi.stubEnv('CRON_SECRET', 'segredo-certo')
    enviar.mockResolvedValue({ aniversarios: 0, pessoas: 0, enviados: 0, expiradas: 0, falhas: 0 })
    await GET(pedido('Bearer segredo-certo'))
    expect(pedirWidgets).toHaveBeenCalledTimes(1)
  })

  it('falha interna: 500 sem vazar a mensagem', async () => {
    vi.stubEnv('CRON_SECRET', 'segredo-certo')
    enviar.mockRejectedValue(new Error('segredo-vazado'))
    vi.spyOn(console, 'error').mockImplementation(() => {})
    const r = await GET(pedido('Bearer segredo-certo'))
    expect(r.status).toBe(500)
    expect(JSON.stringify(await r.json())).not.toContain('segredo-vazado')
  })
})
