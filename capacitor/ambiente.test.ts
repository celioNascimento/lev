import { describe, expect, it } from 'vitest'
import { ambienteDe, APP_ID, configDoApp, URL_HOMOLOGACAO, urlDoSite } from './ambiente'

describe('ambienteDe', () => {
  it('sem nada (ou vazio) é homologação', () => {
    expect(ambienteDe({})).toBe('homologacao')
    expect(ambienteDe({ LEVIA_AMBIENTE: '  ' })).toBe('homologacao')
    expect(ambienteDe({ LEVIA_AMBIENTE: 'Homologacao' })).toBe('homologacao')
  })
  it('produção só quando pedida por extenso', () => {
    expect(ambienteDe({ LEVIA_AMBIENTE: 'producao' })).toBe('producao')
    expect(ambienteDe({ LEVIA_AMBIENTE: 'PRODUCAO' })).toBe('producao')
  })
  it('valor estranho falha, em vez de cair em um ambiente por engano', () => {
    expect(() => ambienteDe({ LEVIA_AMBIENTE: 'prod' })).toThrow(/inválido/)
  })
})

describe('urlDoSite', () => {
  it('aceita só o endereço do site em https', () => {
    expect(urlDoSite('https://levia.exemplo.com.br', 'X')).toBe('https://levia.exemplo.com.br')
    expect(urlDoSite('https://levia.exemplo.com.br/', 'X')).toBe('https://levia.exemplo.com.br')
  })
  it.each([undefined, '', 'levia.com.br', 'http://levia.com.br', 'https://levia.com.br/app', 'https://u:s@levia.com.br', 'https://levia.com.br?x=1', 'https://levia.com.br/#a'])('recusa %s', (v) => {
    expect(() => urlDoSite(v, 'LEVIA_URL_PRODUCAO')).toThrow(/LEVIA_URL_PRODUCAO/)
  })
})

describe('configDoApp', () => {
  it('homologação abre o site de homologação e só navega nele', () => {
    const c = configDoApp({})
    expect(c.appId).toBe(APP_ID)
    expect(c.server).toMatchObject({ url: URL_HOMOLOGACAO, allowNavigation: ['lev-mocha.vercel.app'], cleartext: false })
  })
  it('produção exige o endereço e usa o dado, nunca o de homologação', () => {
    expect(() => configDoApp({ LEVIA_AMBIENTE: 'producao' })).toThrow(/LEVIA_URL_PRODUCAO/)
    const c = configDoApp({ LEVIA_AMBIENTE: 'producao', LEVIA_URL_PRODUCAO: 'https://levia.exemplo.com.br' })
    expect(c.server.url).toBe('https://levia.exemplo.com.br')
    expect(c.server.allowNavigation).toEqual(['levia.exemplo.com.br'])
  })
  it('o applicationId é o decidido pelo Célio', () => {
    expect(APP_ID).toBe('com.celionascimento.levia')
  })
})
