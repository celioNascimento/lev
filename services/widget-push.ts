import type { SupabaseClient } from '@supabase/supabase-js'
import { criarClienteAdmin } from '@/lib/supabase/admin'
import { validarTokenFcm, ERRO_PUSH_TOKEN } from '@/lib/widget/push'
import { criarEnviadorFcm, lerConfigFcm, type EnviarFcm } from './fcm-envio'

// Push silencioso do widget (PR 6a): guarda o token do aparelho e pede "releia o servidor" quando algo importante muda.
// É sempre "melhor esforço": nada aqui pode derrubar a ação que o chamou (revogar, cron...), por isso nada lança erro.

export type AparelhoComToken = { id: string; userId: string; token: string }

export interface PushWidgetRepo {
  // Aparelhos NÃO revogados com token. Sem userIds = todos.
  comToken(userIds?: string[]): Promise<AparelhoComToken[]>
  // Token de um aparelho específico (mesmo revogado: é para avisar que foi desconectado).
  tokenDoAparelho(id: string): Promise<string | null>
  gravarToken(sessaoId: string, userId: string, token: string | null, quando: string): Promise<boolean>
  limparTokens(ids: string[]): Promise<void>
}

export type RelatorioDoPush = { enviados: number; expirados: number; falhas: number }
const VAZIO: RelatorioDoPush = { enviados: 0, expirados: 0, falhas: 0 }

async function enviarPara(lista: AparelhoComToken[], enviar: EnviarFcm, repo: PushWidgetRepo): Promise<RelatorioDoPush> {
  const r = { ...VAZIO }
  const mortos: string[] = []
  for (const a of lista) {
    const res = await enviar(a.token).catch(() => 'falhou' as const)
    if (res === 'ok') r.enviados += 1
    else if (res === 'expirada') { r.expirados += 1; mortos.push(a.id) }
    else r.falhas += 1
  }
  if (mortos.length > 0) await repo.limparTokens(mortos).catch(() => {})
  return r
}

// Pede a releitura nos widgets dessas pessoas (ou de todas, sem lista). Nunca lança erro.
export async function atualizarWidgets(repo: PushWidgetRepo, enviar: EnviarFcm | null, userIds?: string[]): Promise<RelatorioDoPush> {
  if (!enviar) return VAZIO
  try {
    if (userIds && userIds.length === 0) return VAZIO
    return await enviarPara(await repo.comToken(userIds), enviar, repo)
  } catch (e) {
    console.error('Falha ao atualizar os widgets:', e instanceof Error ? e.message : 'erro desconhecido')
    return VAZIO
  }
}

// Avisa um aparelho só (ex.: foi desconectado por outra pessoa, para o widget trocar para "Toque para conectar" na hora).
export async function atualizarUmAparelho(repo: PushWidgetRepo, enviar: EnviarFcm | null, token: string | null): Promise<void> {
  if (!enviar || !token) return
  await enviar(token).catch(() => {})
}

// Guarda (ou, com null, tira) o token do aparelho dono desta sessão.
export async function registrarTokenDoPush(repo: PushWidgetRepo, userId: string, sessaoId: string | null, valor: unknown, agora: Date): Promise<{ ok: true } | { ok: false; erro: string }> {
  if (!sessaoId) return { ok: false, erro: ERRO_PUSH_TOKEN }
  let token: string | null = null
  if (valor !== null) {
    const v = validarTokenFcm(valor)
    if (!v.ok) return { ok: false, erro: ERRO_PUSH_TOKEN }
    token = v.token
  }
  const gravou = await repo.gravarToken(sessaoId, userId, token, agora.toISOString())
  return gravou ? { ok: true } : { ok: false, erro: ERRO_PUSH_TOKEN }
}

// ---- ligação com o banco e o FCM de verdade ----

export function criarPushWidgetRepo(db: SupabaseClient): PushWidgetRepo {
  const falha = (acao: string, erro: { message: string }): never => {
    throw new Error(`Falha ao ${acao}: ${erro.message}`)
  }
  return {
    async comToken(userIds) {
      let q = db.from('aparelhos_widget').select('id, user_id, fcm_token').not('fcm_token', 'is', null).is('revogado_em', null)
      if (userIds) q = q.in('user_id', userIds)
      const { data, error } = await q
      if (error) falha('ler os aparelhos com push', error)
      return ((data ?? []) as { id: string; user_id: string; fcm_token: string }[]).map((l) => ({ id: l.id, userId: l.user_id, token: l.fcm_token }))
    },
    async tokenDoAparelho(id) {
      const { data, error } = await db.from('aparelhos_widget').select('fcm_token').eq('id', id).maybeSingle()
      if (error) falha('ler o token do aparelho', error)
      return (data as { fcm_token: string | null } | null)?.fcm_token ?? null
    },
    async gravarToken(sessaoId, userId, token, quando) {
      // Só o aparelho ativo desta pessoa e desta sessão pode ter o token trocado.
      const { data, error } = await db
        .from('aparelhos_widget')
        .update({ fcm_token: token, fcm_token_em: token ? quando : null })
        .eq('sessao_id', sessaoId)
        .eq('user_id', userId)
        .is('revogado_em', null)
        .select('id')
      if (error) falha('gravar o token do aparelho', error)
      return (data ?? []).length > 0
    },
    async limparTokens(ids) {
      const { error } = await db.from('aparelhos_widget').update({ fcm_token: null, fcm_token_em: null }).in('id', ids)
      if (error) falha('limpar tokens vencidos', error)
    },
  }
}

// Push ligado só se as variáveis do Firebase existirem; senão, tudo vira "não faz nada".
export function criarEnviadorOpcional(env: Record<string, string | undefined> = process.env): EnviarFcm | null {
  try {
    const config = lerConfigFcm(env)
    return config ? criarEnviadorFcm(config) : null
  } catch (e) {
    console.error(e instanceof Error ? e.message : 'push do widget mal configurado')
    return null
  }
}

// Atalho para os crons e ações: todos os widgets (ou os dessas pessoas). Nunca lança erro.
export async function pedirAtualizacaoDosWidgets(userIds?: string[]): Promise<RelatorioDoPush> {
  try {
    const enviar = criarEnviadorOpcional()
    if (!enviar) return VAZIO
    return await atualizarWidgets(criarPushWidgetRepo(criarClienteAdmin()), enviar, userIds)
  } catch (e) {
    console.error('Falha ao pedir atualização dos widgets:', e instanceof Error ? e.message : 'erro desconhecido')
    return VAZIO
  }
}
