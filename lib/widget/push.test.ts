import { describe, expect, it } from 'vitest'
import { classificarRespostaFcm, montarMensagem, validarTokenFcm } from './push'

describe('validarTokenFcm', () => {
  it('aceita um token comum e tira os espaços das pontas', () => {
    expect(validarTokenFcm('  abc123:APA91b-_xyz.01234567890  ')).toEqual({ ok: true, token: 'abc123:APA91b-_xyz.01234567890' })
  })
  it.each([[null], [undefined], [42], [''], ['curto'], ['x'.repeat(4097)], ['com espaço no meio 1234567890'], ['quebra\nde-linha-1234567890'], ['aspas"1234567890123456']])('recusa %j', (v) => {
    expect(validarTokenFcm(v).ok).toBe(false)
  })
})

describe('montarMensagem', () => {
  it('só dados e prioridade alta, sem notificação nem nenhum dado da casa', () => {
    const m = montarMensagem('tok')
    expect(m.message.token).toBe('tok')
    expect(m.message.data).toEqual({ tipo: 'atualizar-widget' })
    expect(m.message).not.toHaveProperty('notification')
    expect(m.message.android).toEqual({ priority: 'HIGH', ttl: '3600s', collapse_key: 'atualizar-widget' })
  })
})

describe('classificarRespostaFcm', () => {
  it('2xx é ok', () => expect(classificarRespostaFcm(200, {})).toBe('ok'))
  it('404 e UNREGISTERED: o token morreu', () => {
    expect(classificarRespostaFcm(404, null)).toBe('expirada')
    expect(classificarRespostaFcm(400, { error: { details: [{ errorCode: 'UNREGISTERED' }] } })).toBe('expirada')
  })
  it('400 com INVALID_ARGUMENT: token inválido, some', () => {
    expect(classificarRespostaFcm(400, { error: { status: 'INVALID_ARGUMENT' } })).toBe('expirada')
  })
  it('400 sem o código, 401, 429 e 5xx são falhas passageiras', () => {
    for (const s of [400, 401, 403, 429, 500, 503]) expect(classificarRespostaFcm(s, {})).toBe('falhou')
  })
})
