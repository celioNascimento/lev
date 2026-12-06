import { beforeEach, describe, expect, it, vi } from 'vitest'

const ler = vi.fn()
vi.mock('@/services/widget', () => ({ lerPayloadDoWidget: (...a: unknown[]) => ler(...a), criarClienteDoToken: () => ({}) }))
vi.mock('@/lib/supabase/admin', () => ({ criarClienteAdmin: () => ({}) }))
vi.mock('@/services/aparelhos-widget-repo', () => ({ criarAparelhosRepo: () => ({}) }))
vi.mock('@/services/aparelhos-widget', () => ({ aparelhoEstaAtivo: async () => true }))

import { GET } from './route'

const pedido = (auth?: string, busca = '') => new Request(`http://localhost/api/widget${busca}`, { headers: auth ? { authorization: auth } : {} })

beforeEach(() => {
  ler.mockReset()
})

describe('GET /api/widget', () => {
  it('sem token: 401 e nada é lido', async () => {
    const r = await GET(pedido())
    expect(r.status).toBe(401)
    expect(await r.json()).toEqual({ erro: 'sem-login' })
    expect(ler).not.toHaveBeenCalled()
  })

  it('cabeçalho fora do formato Bearer: 401', async () => {
    expect((await GET(pedido('Basic abc'))).status).toBe(401)
    expect(ler).not.toHaveBeenCalled()
  })

  it('token recusado pelo servidor: 401', async () => {
    ler.mockResolvedValue({ ok: false, erro: 'sem-login' })
    expect((await GET(pedido('Bearer t'))).status).toBe(401)
  })

  it('conta que o app também bloquearia: 403', async () => {
    ler.mockResolvedValue({ ok: false, erro: 'acesso-bloqueado' })
    const r = await GET(pedido('Bearer t'))
    expect(r.status).toBe(403)
    expect(await r.json()).toEqual({ erro: 'acesso-bloqueado' })
  })

  it('aparelho revogado ou sem registro: 403 com o motivo certo', async () => {
    ler.mockResolvedValue({ ok: false, erro: 'aparelho-desconectado' })
    const r = await GET(pedido('Bearer t'))
    expect(r.status).toBe(403)
    expect(await r.json()).toEqual({ erro: 'aparelho-desconectado' })
  })

  it('tudo certo: 200, sem cache, e as opções da busca chegam ao service', async () => {
    ler.mockResolvedValue({ ok: true, payload: { versao: 1 } })
    const r = await GET(pedido('Bearer t', '?espaco=meu&valores=0'))
    expect(r.status).toBe(200)
    expect(r.headers.get('cache-control')).toBe('no-store')
    expect(await r.json()).toEqual({ versao: 1 })
    expect(ler).toHaveBeenCalledWith('t', { espaco: 'meu', esconderValores: true, blocos: null }, expect.anything())
  })

  it('a lista de blocos da busca chega ao service', async () => {
    ler.mockResolvedValue({ ok: true, payload: {} })
    await GET(pedido('Bearer t', '?blocos=fatura,saldo'))
    expect(ler).toHaveBeenCalledWith('t', expect.objectContaining({ blocos: ['fatura', 'saldo'] }), expect.anything())
  })

  it('falha interna: 500 sem vazar a mensagem nem o token', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    ler.mockRejectedValue(new Error('segredo-interno'))
    const r = await GET(pedido('Bearer token-secreto'))
    expect(r.status).toBe(500)
    const corpo = JSON.stringify(await r.json())
    expect(corpo).not.toContain('segredo-interno')
    expect(corpo).not.toContain('token-secreto')
  })
})
