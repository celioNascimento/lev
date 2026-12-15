'use server'

import { revalidatePath } from 'next/cache'
import { obterUsuarioAtual } from '@/lib/auth/sessao'
import { chaveDeTeste } from '@/lib/muse/chave'
import { criarClienteAdmin } from '@/lib/supabase/admin'
import { criarClienteServidor } from '@/lib/supabase/server'
import { ERRO_MUSE_FALHA, criarChave, revogarChave, type ChaveNaLista } from '@/services/chaves-muse'
import { criarChavesRepo } from '@/services/chaves-muse-repo'

// Gerar e revogar chaves do Muse. O id de quem pede e o nível de segurança vêm da SESSÃO (nunca do pedido): o serviço só deixa
// adulto com senha + código mexer nas chaves. A chave nova volta aqui UMA vez, para a tela mostrar; nunca vai para URL, log nem banco.

export type RespostaDeCriarChave = { ok: true; chave: string; item: ChaveNaLista } | { ok: false; erro: string }
export type RespostaDeRevogarChave = { ok: true } | { ok: false; erro: string }

async function pedido() {
  const usuario = await obterUsuarioAtual()
  if (!usuario) return null
  const supabase = await criarClienteServidor()
  const { data } = await supabase.auth.mfa.getAuthenticatorAssuranceLevel()
  return { userId: usuario.id, nivel: data?.currentLevel === 'aal2' ? ('aal2' as const) : data?.currentLevel === 'aal1' ? ('aal1' as const) : null, agora: new Date() }
}

// `escopo`: "leitura" (padrão) ou "agenda". Qualquer outro valor vira "leitura" no serviço.
export async function criarChaveAcao(nome: unknown, escopo?: unknown): Promise<RespostaDeCriarChave> {
  try {
    const p = await pedido()
    if (!p) return { ok: false, erro: 'Entre no Levia de novo para continuar.' }
    const r = await criarChave(criarChavesRepo(criarClienteAdmin()), p, { nome, escopo }, { teste: chaveDeTeste() })
    if (r.ok) revalidatePath('/seguranca/muse', 'layout')
    return r
  } catch (e) {
    console.error('Falha ao criar a chave do Muse:', e instanceof Error ? e.message : 'erro desconhecido')
    return { ok: false, erro: ERRO_MUSE_FALHA }
  }
}

export async function revogarChaveAcao(id: unknown): Promise<RespostaDeRevogarChave> {
  try {
    const p = await pedido()
    if (!p) return { ok: false, erro: 'Entre no Levia de novo para continuar.' }
    const r = await revogarChave(criarChavesRepo(criarClienteAdmin()), p, id)
    if (r.ok) revalidatePath('/seguranca/muse', 'layout')
    return r
  } catch (e) {
    console.error('Falha ao revogar a chave do Muse:', e instanceof Error ? e.message : 'erro desconhecido')
    return { ok: false, erro: ERRO_MUSE_FALHA }
  }
}
