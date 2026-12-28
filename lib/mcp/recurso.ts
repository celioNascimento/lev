// Conector do Claude, PR 3: como o Claude descobre onde fazer login (OAuth). Só regras puras.
// Sem token, a rota /api/mcp responde 401 com o cabeçalho WWW-Authenticate apontando para o documento do recurso
// (/api/mcp/recurso). O documento diz qual é o servidor de autorização: o servidor OAuth 2.1 do Supabase do Levia.

export const CAMINHO_DO_MCP = '/api/mcp'
export const CAMINHO_DO_RECURSO = '/api/mcp/recurso'

// O endereço público do Levia: MCP_URL_PUBLICA (se cadastrada na Vercel) ou o endereço que chegou no pedido.
// O `resource` do documento precisa ser exatamente o endereço que a pessoa cola no Claude, por isso a variável existe.
export function baseDoLevia(env: Record<string, string | undefined>, cabecalhos: { host: string | null; proto: string | null }): string | null {
  const fixa = env.MCP_URL_PUBLICA?.trim().replace(/\/+$/, '')
  if (fixa) return /^https:\/\/[^/\s]+$/.test(fixa) ? fixa : null
  const host = cabecalhos.host?.trim()
  if (!host || !/^[A-Za-z0-9.-]+(:\d+)?$/.test(host)) return null
  const proto = cabecalhos.proto === 'http' && /^(localhost|127\.0\.0\.1)(:\d+)?$/.test(host) ? 'http' : 'https'
  return `${proto}://${host}`
}

// O emissor do servidor OAuth do Supabase: <URL do projeto>/auth/v1.
export function emissorDoSupabase(urlDoProjeto: string | undefined): string | null {
  const u = urlDoProjeto?.trim().replace(/\/+$/, '')
  return u && /^https:\/\/[^/\s]+$/.test(u) ? `${u}/auth/v1` : null
}

// Documento do recurso protegido (RFC 9728). Sem dado de ninguém; por isso abre sem token.
export function documentoDoRecurso(base: string, emissor: string) {
  return {
    resource: `${base}${CAMINHO_DO_MCP}`,
    authorization_servers: [emissor],
    bearer_methods_supported: ['header'],
    // O servidor OAuth do Supabase não tem escopos próprios; "email" é o padrão dele e basta para o login.
    scopes_supported: ['email'],
    resource_name: 'Levia',
  }
}

export const cabecalhoDoDesafio = (base: string, erro?: 'invalid_token'): string =>
  `Bearer resource_metadata="${base}${CAMINHO_DO_RECURSO}"${erro ? `, error="${erro}"` : ''}`

// O token vem só no cabeçalho Authorization (nunca na URL).
export function tokenDoCabecalho(cabecalho: string | null | undefined): string | null {
  const m = /^Bearer ([A-Za-z0-9._~+/=-]{20,4096})$/.exec(cabecalho?.trim() ?? '')
  return m ? m[1] : null
}
