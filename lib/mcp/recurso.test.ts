import { describe, expect, it } from 'vitest'
import { baseDoLevia, cabecalhoDoDesafio, documentoDoRecurso, emissorDoSupabase, tokenDoCabecalho } from './recurso'

describe('endereço do Levia', () => {
  it('a variável manda, se for https sem caminho', () => {
    expect(baseDoLevia({ MCP_URL_PUBLICA: 'https://levia.vercel.app/' }, { host: 'outro.app', proto: 'https' })).toBe('https://levia.vercel.app')
    expect(baseDoLevia({ MCP_URL_PUBLICA: 'http://levia.vercel.app' }, { host: 'outro.app', proto: 'https' })).toBeNull()
    expect(baseDoLevia({ MCP_URL_PUBLICA: 'https://levia.vercel.app/x' }, { host: null, proto: null })).toBeNull()
  })
  it('sem variável, usa o host do pedido; http só no próprio aparelho', () => {
    expect(baseDoLevia({}, { host: 'lev-git-x.vercel.app', proto: 'https' })).toBe('https://lev-git-x.vercel.app')
    expect(baseDoLevia({}, { host: 'localhost:3000', proto: 'http' })).toBe('http://localhost:3000')
    expect(baseDoLevia({}, { host: 'levia.app', proto: 'http' })).toBe('https://levia.app')
    expect(baseDoLevia({}, { host: 'mal"host', proto: 'https' })).toBeNull()
    expect(baseDoLevia({}, { host: null, proto: null })).toBeNull()
  })
})

describe('servidor de autorização', () => {
  it('é o /auth/v1 do projeto do Supabase', () => {
    expect(emissorDoSupabase('https://abc.supabase.co/')).toBe('https://abc.supabase.co/auth/v1')
    expect(emissorDoSupabase('http://abc.supabase.co')).toBeNull()
    expect(emissorDoSupabase(undefined)).toBeNull()
  })
  it('o documento aponta o recurso e o emissor', () => {
    expect(documentoDoRecurso('https://levia.app', 'https://abc.supabase.co/auth/v1')).toEqual({
      resource: 'https://levia.app/api/mcp',
      authorization_servers: ['https://abc.supabase.co/auth/v1'],
      bearer_methods_supported: ['header'],
      scopes_supported: ['email'],
      resource_name: 'Levia',
    })
  })
  it('o desafio aponta o documento', () => {
    expect(cabecalhoDoDesafio('https://levia.app')).toBe('Bearer resource_metadata="https://levia.app/api/mcp/recurso"')
    expect(cabecalhoDoDesafio('https://levia.app', 'invalid_token')).toContain('error="invalid_token"')
  })
})

describe('token', () => {
  it('só Bearer no cabeçalho, com cara de JWT', () => {
    const t = 'eyJhbGciOiJFUzI1NiJ9.eyJzdWIiOiJ4In0.assinatura_abc-123'
    expect(tokenDoCabecalho(`Bearer ${t}`)).toBe(t)
    for (const c of [null, '', 'Basic abc', `bearer ${t}`, 'Bearer curto', `Bearer ${t} extra`]) expect(tokenDoCabecalho(c)).toBeNull()
  })
})
