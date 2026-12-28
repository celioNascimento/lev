import type { SupabaseClient } from '@supabase/supabase-js'
import type { ClaimsDoToken, Verificador } from './mcp-acesso'

// Confere o token OAuth com o Supabase do Levia: assinatura (chaves públicas do projeto, ou o próprio servidor de login quando a
// chave é simétrica) e validade. Devolve só quem é (`sub`) e qual aplicativo (`client_id`).
export function criarVerificador(db: SupabaseClient): Verificador {
  return {
    async claims(token): Promise<ClaimsDoToken | null> {
      const { data, error } = await db.auth.getClaims(token)
      if (error || !data?.claims) return null
      const c = data.claims as Record<string, unknown>
      if (typeof c.sub !== 'string') return null
      return { sub: c.sub, clientId: typeof c.client_id === 'string' ? c.client_id : null }
    },
  }
}
