import { describe, expect, it } from 'vitest'
import { caminhoDoLinkNativo, linkNativoDoCaminho } from './link'

describe('caminhoDoLinkNativo', () => {
  it('devolve o caminho do site, com a busca', () => {
    expect(caminhoDoLinkNativo('levia://app/contas/pagar')).toBe('/contas/pagar')
    expect(caminhoDoLinkNativo('levia://app/contas/pagar?mes=2026-12')).toBe('/contas/pagar?mes=2026-12')
    expect(caminhoDoLinkNativo('levia://app/')).toBe('/')
    expect(caminhoDoLinkNativo('levia://app/projetos/abc-123')).toBe('/projetos/abc-123')
  })

  it.each([
    ['outro esquema', 'https://app/contas'],
    ['esquema do pacote', 'com.celionascimento.levia://app/contas'],
    ['outro host', 'levia://evil.com/contas'],
    ['com porta', 'levia://app:8080/contas'],
    ['com usuário', 'levia://user@app/contas'],
    ['com âncora', 'levia://app/contas#x'],
    ['barra dupla', 'levia://app//evil.com'],
    ['barra dupla no meio', 'levia://app/contas//x'],
    ['ponto-ponto', 'levia://app/contas/../cofre'],
    ['ponto-ponto codificado', 'levia://app/contas/%2e%2e/cofre'],
    ['barra codificada dupla', 'levia://app/%2F%2Fevil.com'],
    ['barra invertida', 'levia://app/contas%5Cx'],
    ['rota de API', 'levia://app/api/widget'],
    ['API sem barra final', 'levia://app/api'],
    ['codificação quebrada', 'levia://app/%E0%A4%A'],
    ['controle', 'levia://app/contas%00'],
    ['sem caminho', 'levia://app'],
    ['lixo', 'isto não é um link'],
    ['vazio', ''],
  ])('recusa %s', (_nome, link) => {
    // "levia://app" sem barra tem pathname vazio: recusado também.
    expect(caminhoDoLinkNativo(link)).toBeNull()
  })

  it('recusa caminho e busca grandes demais', () => {
    expect(caminhoDoLinkNativo(`levia://app/${'a'.repeat(400)}`)).toBeNull()
    expect(caminhoDoLinkNativo(`levia://app/contas?x=${'a'.repeat(300)}`)).toBeNull()
  })
})

describe('linkNativoDoCaminho', () => {
  it('monta o link do widget e ele volta ao mesmo caminho', () => {
    const link = linkNativoDoCaminho('/contas/pagar')
    expect(link).toBe('levia://app/contas/pagar')
    expect(caminhoDoLinkNativo(link as string)).toBe('/contas/pagar')
  })
  it('caminho fora do formato não vira link', () => {
    expect(linkNativoDoCaminho('//evil.com')).toBeNull()
    expect(linkNativoDoCaminho('/api/widget')).toBeNull()
    expect(linkNativoDoCaminho('contas')).toBeNull()
  })
})
