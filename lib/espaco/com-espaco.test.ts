import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { criando, editando, MSG_EDITAR, MSG_ESCOLHER, registrarPerguntador } from './com-espaco'
import { gravarEspacoNoNavegador, lerEspacoDoNavegador } from './navegador'

beforeEach(() => {
  document.cookie = 'lev_espaco=; path=/; max-age=0'
})
afterEach(() => {
  registrarPerguntador(async () => null)()
})

describe('navegador (cookie do espaço)', () => {
  it('sem cookie é a família; grava e lê de volta; valor estranho volta ao padrão', () => {
    expect(lerEspacoDoNavegador()).toBe('familia')
    gravarEspacoNoNavegador('meu')
    expect(lerEspacoDoNavegador()).toBe('meu')
    document.cookie = 'lev_espaco=outra; path=/'
    expect(lerEspacoDoNavegador()).toBe('familia')
  })
})

describe('editando', () => {
  it('em Meu e em Família chama a ação normalmente', async () => {
    const acao = vi.fn().mockResolvedValue({ ok: true })
    for (const e of ['meu', 'familia'] as const) {
      gravarEspacoNoNavegador(e)
      expect(await editando(acao)('x')).toEqual({ ok: true })
    }
    expect(acao).toHaveBeenCalledTimes(2)
  })
  it('em Tudo não chama o servidor e explica', async () => {
    const acao = vi.fn()
    gravarEspacoNoNavegador('tudo')
    expect(await editando(acao)()).toEqual({ ok: false, erro: MSG_EDITAR })
    expect(acao).not.toHaveBeenCalled()
  })
})

describe('criando', () => {
  it('fora de Tudo chama direto, sem perguntar', async () => {
    const pergunta = vi.fn()
    registrarPerguntador(pergunta)
    const acao = vi.fn().mockResolvedValue({ ok: true })
    gravarEspacoNoNavegador('familia')
    await criando(acao)('a')
    expect(pergunta).not.toHaveBeenCalled()
    expect(acao).toHaveBeenCalledWith('a')
  })
  it('em Tudo pergunta, grava com o espaço escolhido só durante a ação e volta para Tudo', async () => {
    registrarPerguntador(async () => 'meu')
    let durante = ''
    const acao = vi.fn(async () => {
      durante = lerEspacoDoNavegador()
      return { ok: true as const }
    })
    gravarEspacoNoNavegador('tudo')
    expect(await criando(acao)()).toEqual({ ok: true })
    expect(durante).toBe('meu')
    expect(lerEspacoDoNavegador()).toBe('tudo')
  })
  it('volta para Tudo mesmo se a ação falhar', async () => {
    registrarPerguntador(async () => 'familia')
    gravarEspacoNoNavegador('tudo')
    await expect(criando(async () => { throw new Error('caiu') })()).rejects.toThrow('caiu')
    expect(lerEspacoDoNavegador()).toBe('tudo')
  })
  it('se a pessoa fechar a pergunta, não chama o servidor', async () => {
    registrarPerguntador(async () => null)
    const acao = vi.fn()
    gravarEspacoNoNavegador('tudo')
    expect(await criando(acao)()).toEqual({ ok: false, erro: MSG_ESCOLHER })
    expect(acao).not.toHaveBeenCalled()
  })
  it('sem a folha na tela, também não chama', async () => {
    const acao = vi.fn()
    gravarEspacoNoNavegador('tudo')
    expect(await criando(acao)()).toEqual({ ok: false, erro: MSG_ESCOLHER })
  })
})
