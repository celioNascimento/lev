import { beforeEach, describe, expect, it, vi } from 'vitest'
import { atualizarUmAparelho, atualizarWidgets, criarEnviadorOpcional, registrarTokenDoPush, type PushWidgetRepo } from './widget-push'

const TOKEN = 't'.repeat(40)
const repo = (): PushWidgetRepo & { [k in keyof PushWidgetRepo]: ReturnType<typeof vi.fn> } => ({
  comToken: vi.fn().mockResolvedValue([]),
  tokenDoAparelho: vi.fn().mockResolvedValue(null),
  gravarToken: vi.fn().mockResolvedValue(true),
  limparTokens: vi.fn().mockResolvedValue(undefined),
})

beforeEach(() => vi.spyOn(console, 'error').mockImplementation(() => {}))

describe('atualizarWidgets', () => {
  it('push desligado (sem enviador): não lê nem envia nada', async () => {
    const r = repo()
    expect(await atualizarWidgets(r, null)).toEqual({ enviados: 0, expirados: 0, falhas: 0 })
    expect(r.comToken).not.toHaveBeenCalled()
  })

  it('lista de pessoas vazia: nada a fazer', async () => {
    const r = repo()
    const enviar = vi.fn()
    await atualizarWidgets(r, enviar, [])
    expect(r.comToken).not.toHaveBeenCalled()
    expect(enviar).not.toHaveBeenCalled()
  })

  it('sem lista, chama todos; conta enviados, expirados e falhas; só os expirados perdem o token', async () => {
    const r = repo()
    r.comToken.mockResolvedValue([
      { id: 'a', userId: 'u1', token: 'ta' },
      { id: 'b', userId: 'u1', token: 'tb' },
      { id: 'c', userId: 'u2', token: 'tc' },
    ])
    const enviar = vi.fn().mockResolvedValueOnce('ok').mockResolvedValueOnce('expirada').mockResolvedValueOnce('falhou')
    expect(await atualizarWidgets(r, enviar)).toEqual({ enviados: 1, expirados: 1, falhas: 1 })
    expect(r.comToken).toHaveBeenCalledWith(undefined)
    expect(r.limparTokens).toHaveBeenCalledWith(['b'])
  })

  it('um envio que lança erro não impede os outros', async () => {
    const r = repo()
    r.comToken.mockResolvedValue([{ id: 'a', userId: 'u', token: 'ta' }, { id: 'b', userId: 'u', token: 'tb' }])
    const enviar = vi.fn().mockRejectedValueOnce(new Error('x')).mockResolvedValueOnce('ok')
    expect(await atualizarWidgets(r, enviar)).toEqual({ enviados: 1, expirados: 0, falhas: 1 })
  })

  it('erro no banco nunca sobe (a ação que chamou não pode falhar por causa do push)', async () => {
    const r = repo()
    r.comToken.mockRejectedValue(new Error('banco caiu'))
    await expect(atualizarWidgets(r, vi.fn(), ['u1'])).resolves.toEqual({ enviados: 0, expirados: 0, falhas: 0 })
  })
})

describe('atualizarUmAparelho', () => {
  it('sem enviador ou sem token, não faz nada; com os dois, envia; erro não sobe', async () => {
    const enviar = vi.fn().mockResolvedValue('ok')
    await atualizarUmAparelho(repo(), null, 'tok')
    await atualizarUmAparelho(repo(), enviar, null)
    expect(enviar).not.toHaveBeenCalled()
    await atualizarUmAparelho(repo(), enviar, 'tok')
    expect(enviar).toHaveBeenCalledWith('tok')
    await expect(atualizarUmAparelho(repo(), vi.fn().mockRejectedValue(new Error('x')), 'tok')).resolves.toBeUndefined()
  })
})

describe('registrarTokenDoPush', () => {
  const agora = new Date('2026-12-09T12:00:00Z')
  it('guarda o token válido no aparelho desta pessoa e desta sessão', async () => {
    const r = repo()
    expect(await registrarTokenDoPush(r, 'u1', 's1', TOKEN, agora)).toEqual({ ok: true })
    expect(r.gravarToken).toHaveBeenCalledWith('s1', 'u1', TOKEN, agora.toISOString())
  })
  it('null tira o token', async () => {
    const r = repo()
    await registrarTokenDoPush(r, 'u1', 's1', null, agora)
    expect(r.gravarToken).toHaveBeenCalledWith('s1', 'u1', null, agora.toISOString())
  })
  it('token inválido, indefinido ou sem sessão: recusa e não grava', async () => {
    const r = repo()
    for (const v of ['curto', undefined, 123]) expect((await registrarTokenDoPush(r, 'u1', 's1', v, agora)).ok).toBe(false)
    expect((await registrarTokenDoPush(r, 'u1', null, TOKEN, agora)).ok).toBe(false)
    expect(r.gravarToken).not.toHaveBeenCalled()
  })
  it('aparelho que não é desta pessoa/sessão ou já revogado (nada atualizado): recusa', async () => {
    const r = repo()
    r.gravarToken.mockResolvedValue(false)
    expect((await registrarTokenDoPush(r, 'u1', 's1', TOKEN, agora)).ok).toBe(false)
  })
})

describe('criarEnviadorOpcional', () => {
  it('sem variáveis: null (push desligado)', () => expect(criarEnviadorOpcional({})).toBeNull())
  it('mal configurado: null e só um log, sem lançar', () => {
    expect(criarEnviadorOpcional({ FIREBASE_PROJECT_ID: 'p' })).toBeNull()
    expect(console.error).toHaveBeenCalled()
  })
})
