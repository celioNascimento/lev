import { afterEach, describe, expect, it, vi } from 'vitest'

const enviar = vi.fn()
const enviarLembretes = vi.fn()
vi.mock('@/services/avisos-compromissos', () => ({ enviarAvisosDeCompromissos: (...a: unknown[]) => enviar(...a) }))
vi.mock('@/services/avisos-lembretes', () => ({ enviarAvisosDeLembretes: (...a: unknown[]) => enviarLembretes(...a) }))
vi.mock('@/services/avisos-casa-repo', () => ({ criarAvisosCasaRepo: () => ({}) }))
vi.mock('@/lib/supabase/admin', () => ({ criarClienteAdmin: () => ({}) }))
vi.mock('@/services/avisos-compromissos-repo', () => ({ criarAvisosCompromissosRepo: () => ({}) }))
vi.mock('@/services/quadro-avisos-repo', () => ({ criarAvisadorDoServidor: () => async () => {} }))

import { GET } from './route'

const pedido = (auth?: string) => new Request('http://localhost/api/cron/avisar-compromissos', { headers: auth ? { authorization: auth } : {} })

afterEach(() => {
  vi.unstubAllEnvs()
  enviar.mockReset()
  enviarLembretes.mockReset()
})

describe('GET /api/cron/avisar-compromissos', () => {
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

  it('com o segredo certo, roda com o dia e a hora de Brasília e devolve só contagens', async () => {
    vi.stubEnv('CRON_SECRET', 'segredo-certo')
    enviar.mockResolvedValue({ umaHora: 2, vespera: 0 })
    enviarLembretes.mockResolvedValue(1)
    const r = await GET(pedido('Bearer segredo-certo'))
    expect(r.status).toBe(200)
    expect(await r.json()).toEqual({ ok: true, umaHora: 2, vespera: 0, lembretes: 1 })
    expect(enviar.mock.calls[0][2]).toEqual({ dia: expect.stringMatching(/^\d{4}-\d{2}-\d{2}$/), hora: expect.stringMatching(/^\d{2}:\d{2}$/) })
    expect(enviarLembretes.mock.calls[0][3]).toEqual(enviar.mock.calls[0][2])
  })

  it('falha nos lembretes não derruba o aviso dos compromissos', async () => {
    vi.stubEnv('CRON_SECRET', 'segredo-certo')
    enviar.mockResolvedValue({ umaHora: 1, vespera: 0 })
    enviarLembretes.mockRejectedValue(new Error('segredo-vazado'))
    vi.spyOn(console, 'error').mockImplementation(() => {})
    const r = await GET(pedido('Bearer segredo-certo'))
    expect(r.status).toBe(200)
    expect(await r.json()).toEqual({ ok: true, umaHora: 1, vespera: 0, lembretes: 0 })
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
