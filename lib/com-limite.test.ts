import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { comLimite, mensagemDeFalha, MENSAGEM_FALHA_ENVIO, MENSAGEM_SEM_RESPOSTA, SemResposta } from './com-limite'

beforeEach(() => vi.useFakeTimers())
afterEach(() => vi.useRealTimers())

describe('comLimite', () => {
  it('devolve o que a promessa devolveu, se vier a tempo', async () => {
    await expect(comLimite(Promise.resolve('ok'), 1000)).resolves.toBe('ok')
  })

  it('repassa o erro da própria promessa', async () => {
    await expect(comLimite(Promise.reject(new Error('rede')), 1000)).rejects.toThrow('rede')
  })

  it('desiste com SemResposta quando a promessa nunca volta', async () => {
    const f = comLimite(new Promise<string>(() => {}), 1000)
    const resultado = expect(f).rejects.toBeInstanceOf(SemResposta)
    await vi.advanceTimersByTimeAsync(1000)
    await resultado
  })

  it('não deixa relógio pendente depois de uma resposta a tempo', async () => {
    await comLimite(Promise.resolve(1), 1000)
    expect(vi.getTimerCount()).toBe(0)
  })
})

describe('mensagemDeFalha', () => {
  it('separa "não respondeu" de falha comum', () => {
    expect(mensagemDeFalha(new SemResposta())).toBe(MENSAGEM_SEM_RESPOSTA)
    expect(mensagemDeFalha(new Error('Failed to fetch'))).toBe(MENSAGEM_FALHA_ENVIO)
    expect(mensagemDeFalha('qualquer coisa')).toBe(MENSAGEM_FALHA_ENVIO)
  })
})
