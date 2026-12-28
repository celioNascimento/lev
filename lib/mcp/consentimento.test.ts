import { describe, expect, it } from 'vitest'
import {
  CAMINHO_DO_CONSENTIMENTO,
  avisoDoCliente,
  buscaParaOLogin,
  caminhoDoConsentimento,
  destinoAposLogin,
  idDaAutorizacao,
  nomeDoCliente,
  retornoConfere,
  retornoDoCliente,
} from './consentimento'

const ID = 'a1b2c3d4-e5f6-7890-abcd-ef1234567890'

describe('id da autorização', () => {
  it('aceita texto de URL de 8 a 200 letras', () => {
    expect(idDaAutorizacao(ID)).toBe(ID)
    expect(idDaAutorizacao('abc_DEF.123~x')).toBe('abc_DEF.123~x')
  })
  it('recusa curto, longo, com símbolo ou de outro tipo', () => {
    for (const v of ['curto', 'x'.repeat(201), 'abc/../def', 'a b c d e f g h', 'https://x.y/z', '<script>', null, undefined, 123]) expect(idDaAutorizacao(v)).toBeNull()
  })
  it('monta o caminho do consentimento', () => {
    expect(caminhoDoConsentimento(ID)).toBe(`/oauth/consentimento?authorization_id=${ID}`)
  })
})

describe('o id sobrevive ao login', () => {
  const busca = (s: string) => new URLSearchParams(s)
  it('leva o id para /entrar e /verificar, só a partir do consentimento', () => {
    expect(buscaParaOLogin(CAMINHO_DO_CONSENTIMENTO, busca(`authorization_id=${ID}`), '/entrar')).toBe(`autorizacao=${ID}`)
    expect(buscaParaOLogin(`${CAMINHO_DO_CONSENTIMENTO}/`, busca(`authorization_id=${ID}`), '/verificar')).toBe(`autorizacao=${ID}`)
    expect(buscaParaOLogin(CAMINHO_DO_CONSENTIMENTO, busca(`autorizacao=${ID}`), '/verificar')).toBe(`autorizacao=${ID}`)
  })
  it('não leva nada para outro destino, de outra tela ou com id ruim', () => {
    expect(buscaParaOLogin(CAMINHO_DO_CONSENTIMENTO, busca(`authorization_id=${ID}`), '/seguranca/configurar')).toBeNull()
    expect(buscaParaOLogin('/contas', busca(`authorization_id=${ID}`), '/entrar')).toBeNull()
    expect(buscaParaOLogin(CAMINHO_DO_CONSENTIMENTO, busca('authorization_id=ruim/'), '/entrar')).toBeNull()
    expect(buscaParaOLogin(CAMINHO_DO_CONSENTIMENTO, busca(''), '/entrar')).toBeNull()
  })
  it('depois do código, volta ao consentimento; sem id, à tela inicial', () => {
    expect(destinoAposLogin(`?autorizacao=${ID}`)).toBe(`/oauth/consentimento?authorization_id=${ID}`)
    expect(destinoAposLogin('')).toBe('/')
    expect(destinoAposLogin('?autorizacao=https://mal.example')).toBe('/')
    expect(destinoAposLogin('?voltar=/contas')).toBe('/')
  })
})

describe('endereço de volta do cliente', () => {
  it('https vale; http só no próprio aparelho', () => {
    expect(retornoDoCliente('https://claude.ai/api/mcp/auth_callback')).toEqual({ host: 'claude.ai', local: false })
    expect(retornoDoCliente('http://localhost:3118/callback')).toEqual({ host: 'localhost:3118', local: true })
    expect(retornoDoCliente('http://127.0.0.1/callback')).toEqual({ host: '127.0.0.1', local: true })
  })
  it('http de fora, outro protocolo, usuário na URL ou texto ruim é recusado', () => {
    for (const v of ['http://claude.ai/cb', 'javascript:alert(1)', 'ftp://x.y', 'https://u:s@claude.ai/cb', 'não é url', null]) expect(retornoDoCliente(v)).toBeNull()
  })
  it('o endereço final tem de ser o registrado, só com a busca', () => {
    expect(retornoConfere('https://claude.ai/api/mcp/auth_callback?code=x&state=y', 'https://claude.ai/api/mcp/auth_callback')).toBe(true)
    expect(retornoConfere('https://mal.example/api/mcp/auth_callback?code=x', 'https://claude.ai/api/mcp/auth_callback')).toBe(false)
    expect(retornoConfere('https://claude.ai/outro?code=x', 'https://claude.ai/api/mcp/auth_callback')).toBe(false)
    expect(retornoConfere('http://claude.ai/api/mcp/auth_callback?code=x', 'https://claude.ai/api/mcp/auth_callback')).toBe(false)
    expect(retornoConfere(null, 'https://claude.ai/api/mcp/auth_callback')).toBe(false)
  })
})

describe('quem pede', () => {
  it('nome limpo e cortado; sem nome vira texto padrão', () => {
    expect(nomeDoCliente('  Claude\u200b  ')).toBe('Claude')
    expect(nomeDoCliente('x'.repeat(100))).toHaveLength(80)
    expect(nomeDoCliente('')).toBe('Aplicativo sem nome')
    expect(nomeDoCliente(undefined)).toBe('Aplicativo sem nome')
  })
  it('avisa quando diz ser Claude e volta para outro lugar, ou volta para o aparelho', () => {
    expect(avisoDoCliente('Claude', { host: 'claude.ai', local: false })).toBeNull()
    expect(avisoDoCliente('Claude', { host: 'app.claude.com', local: false })).toBeNull()
    expect(avisoDoCliente('Outro app', { host: 'outro.example', local: false })).toBeNull()
    expect(avisoDoCliente('Claude', { host: 'claude.ai.mal.example', local: false })).toContain('claude.ai.mal.example')
    expect(avisoDoCliente('Anthropic Claude', { host: 'mal.example', local: false })).toContain('mal.example')
    expect(avisoDoCliente('Claude Code', { host: 'localhost:3118', local: true })).toContain('neste aparelho')
  })
})
