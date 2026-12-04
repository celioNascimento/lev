import type { SupabaseClient } from '@supabase/supabase-js'
import { criarEnviador, lerConfigPush } from './push-envio'
import { TABELA_AUSENTE } from './contas-a-pagar-repo'
import { criarAvisador, semAviso, type Avisar, type AssinaturasDePessoasRepo } from './quadro-avisos'

// Cliente de SERVIÇO: as assinaturas (endereço e chaves do celular) não podem ser lidas por nenhum cliente do navegador.
export function criarAssinaturasDePessoasRepo(db: SupabaseClient): AssinaturasDePessoasRepo {
  return {
    async assinaturasDe(userIds) {
      const { data, error } = await db.from('assinaturas_push').select('id, user_id, endpoint, p256dh, auth').in('user_id', userIds).limit(500)
      if (error) {
        if (error.code && TABELA_AUSENTE.has(error.code)) return []
        throw new Error(`Falha ao ler as assinaturas de aviso: ${error.message}`)
      }
      return (data ?? []).map((a) => ({ id: String(a.id), userId: String(a.user_id), endpoint: String(a.endpoint), p256dh: String(a.p256dh), auth: String(a.auth) }))
    },
    async removerAssinaturas(ids) {
      if (ids.length === 0) return
      const { error } = await db.from('assinaturas_push').delete().in('id', ids)
      if (error) throw new Error(`Falha ao remover assinaturas vencidas: ${error.message}`)
    },
  }
}

// O avisador de verdade. Enquanto as chaves VAPID não estiverem na Vercel, devolve o "sem aviso" e o Quadro funciona igual,
// só sem o aviso no celular. Quando as chaves entrarem, os avisos começam a chegar sem mudar mais nada.
export function criarAvisadorDoServidor(db: SupabaseClient, env: Record<string, string | undefined> = process.env): Avisar {
  try {
    return criarAvisador(criarAssinaturasDePessoasRepo(db), criarEnviador(lerConfigPush(env)))
  } catch {
    return semAviso
  }
}
