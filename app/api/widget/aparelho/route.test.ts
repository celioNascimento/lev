import { beforeEach, describe, expect, it, vi } from 'vitest'

const conferir = vi.fn()
const registrar = vi.fn()
const desconectar = vi.fn()
vi.mock('@/services/widget', () => ({ conferirLoginDoWidget: (...a: unknown[]) => conferir(...a), criarClienteDoToken: () => ({}) }))
vi.mock('@/services/aparelhos-widget', () => ({
  registrarAparelho: (...a: unknown[]) => registrar(...a),
  desconectarEsteAparelho: (...a: unknown[]) => desconectar(...a),
  aparelhoEstaAtivo: async () => true,
}))
vi.mock('@/services/aparelhos-widget-repo', () => ({ criarAparelhosRepo: () => ({}) }))
const registrarPush = vi.fn()
vi.mock('@/services/widget-push', () => ({ registrarTokenDoPush: (...a: unknown[]) => registrarPush(...a), criarPushWidgetRepo: () => ({}) }))
vi.mock('@/lib/supabase/admin', () => ({ criarClienteAdmin: () => ({}) }))

import { DELETE, PATCH, POST } from './route'

const pedido = (metodo: 'POST' | 'DELETE' | 'PATCH', auth?: string, corpo?: string) =>
  new Request('http://localhost/api/widget/aparelho', { method: metodo, headers: auth ? { authorization: auth } : {}, body: corpo })
const LOGIN = { ok: true, usuario: { id: 'u1' }, sessaoId: 'sessao-1' }

beforeEach(() => {
  conferir.mockReset().mockResolvedValue(LOGIN)
  registrar.mockReset().mockResolvedValue({ ok: true, avisos: [] })
  desconectar.mockReset().mockResolvedValue(undefined)
  registrarPush.mockReset().mockResolvedValue({ ok: true })
})

describe('POST /api/widget/aparelho', () => {
  it('sem token: 401 e nada acontece', async () => {
    const r = await POST(pedido('POST'))
    expect(r.status).toBe(401)
    expect(conferir).not.toHaveBeenCalled()
    expect(registrar).not.toHaveBeenCalled()
  })

  it('confere o login sem exigir aparelho (ele ainda não existe) e registra com o id da sessão do token', async () => {
    const r = await POST(pedido('POST', 'Bearer t', JSON.stringify({ nome: 'Celular', modelo: 'Pixel 8' })))
    expect(r.status).toBe(200)
    expect(r.headers.get('cache-control')).toBe('no-store')
    expect(await r.json()).toEqual({ ok: true, avisos: [] })
    expect(conferir).toHaveBeenCalledWith('t', expect.anything(), false)
    expect(registrar).toHaveBeenCalledWith(expect.anything(), 'u1', 'sessao-1', { nome: 'Celular', modelo: 'Pixel 8' }, expect.any(Date))
  })

  it('devolve os avisos de aparelho cortado por outra pessoa', async () => {
    registrar.mockResolvedValue({ ok: true, avisos: ['O aparelho "A" foi desconectado por Ana.'] })
    expect(await (await POST(pedido('POST', 'Bearer t', '{"nome":"B"}'))).json()).toEqual({ ok: true, avisos: ['O aparelho "A" foi desconectado por Ana.'] })
  })

  it.each([
    ['sem-login', 401],
    ['acesso-bloqueado', 403],
    ['aparelho-desconectado', 403],
  ])('login recusado (%s): %i e nada é registrado', async (erro, status) => {
    conferir.mockResolvedValue({ ok: false, erro })
    expect((await POST(pedido('POST', 'Bearer t', '{"nome":"A"}'))).status).toBe(status)
    expect(registrar).not.toHaveBeenCalled()
  })

  it('limite, nome inválido e sessão encerrada têm status próprios', async () => {
    registrar.mockResolvedValue({ ok: false, motivo: 'limite', erro: 'cheio' })
    expect((await POST(pedido('POST', 'Bearer t', '{"nome":"A"}'))).status).toBe(409)
    registrar.mockResolvedValue({ ok: false, motivo: 'nome', erro: 'nome' })
    expect((await POST(pedido('POST', 'Bearer t', '{"nome":""}'))).status).toBe(400)
    registrar.mockResolvedValue({ ok: false, motivo: 'sessao', erro: 'sessão' })
    expect((await POST(pedido('POST', 'Bearer t', '{"nome":"A"}'))).status).toBe(403)
  })

  it('corpo quebrado, grande demais ou que não é objeto vira corpo vazio (o serviço recusa o nome)', async () => {
    for (const corpo of ['{quebrado', JSON.stringify({ nome: 'x'.repeat(5000) }), '"texto"', '[1]']) {
      registrar.mockClear()
      await POST(pedido('POST', 'Bearer t', corpo))
      const entrada = registrar.mock.calls[0][3] as Record<string, unknown>
      expect(entrada.nome).toBeUndefined()
    }
  })

  it('falha interna: 500 sem vazar a mensagem nem o token', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    registrar.mockRejectedValue(new Error('segredo-interno'))
    const r = await POST(pedido('POST', 'Bearer token-secreto', '{"nome":"A"}'))
    expect(r.status).toBe(500)
    const texto = JSON.stringify(await r.json())
    expect(texto).not.toContain('segredo-interno')
    expect(texto).not.toContain('token-secreto')
  })
})

describe('DELETE /api/widget/aparelho', () => {
  it('sem token: 401', async () => {
    expect((await DELETE(pedido('DELETE'))).status).toBe(401)
    expect(desconectar).not.toHaveBeenCalled()
  })
  it('desconecta este aparelho, usando o id da sessão do token', async () => {
    const r = await DELETE(pedido('DELETE', 'Bearer t'))
    expect(r.status).toBe(200)
    expect(desconectar).toHaveBeenCalledWith(expect.anything(), 'u1', 'sessao-1')
    expect(conferir).toHaveBeenCalledWith('t', expect.anything(), false)
  })
  it('login recusado: nada é desconectado', async () => {
    conferir.mockResolvedValue({ ok: false, erro: 'sem-login' })
    expect((await DELETE(pedido('DELETE', 'Bearer t'))).status).toBe(401)
    expect(desconectar).not.toHaveBeenCalled()
  })
})

describe('PATCH /api/widget/aparelho (token do push)', () => {
  it('sem token: 401', async () => {
    expect((await PATCH(pedido('PATCH'))).status).toBe(401)
    expect(registrarPush).not.toHaveBeenCalled()
  })

  it('exige aparelho ativo (login conferido com o padrão) e guarda o token com o id da sessão do token do widget', async () => {
    const r = await PATCH(pedido('PATCH', 'Bearer t', JSON.stringify({ fcmToken: 'x'.repeat(40) })))
    expect(r.status).toBe(200)
    expect(r.headers.get('cache-control')).toBe('no-store')
    expect(conferir).toHaveBeenCalledWith('t', expect.anything())
    expect(registrarPush).toHaveBeenCalledWith(expect.anything(), 'u1', 'sessao-1', 'x'.repeat(40), expect.any(Date))
  })

  it('null tira o token; corpo sem o campo chega como indefinido (o serviço recusa)', async () => {
    await PATCH(pedido('PATCH', 'Bearer t', '{"fcmToken":null}'))
    expect(registrarPush.mock.calls[0][3]).toBeNull()
    registrarPush.mockResolvedValue({ ok: false, erro: 'ruim' })
    const r = await PATCH(pedido('PATCH', 'Bearer t', '{}'))
    expect(registrarPush.mock.calls[1][3]).toBeUndefined()
    expect(r.status).toBe(400)
  })

  it.each([
    ['sem-login', 401],
    ['aparelho-desconectado', 403],
  ])('login recusado (%s): %i e nada é gravado', async (erro, status) => {
    conferir.mockResolvedValue({ ok: false, erro })
    expect((await PATCH(pedido('PATCH', 'Bearer t', '{"fcmToken":null}'))).status).toBe(status)
    expect(registrarPush).not.toHaveBeenCalled()
  })
})
