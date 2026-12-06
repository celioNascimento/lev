'use server'

import { revalidatePath } from 'next/cache'
import { obterUsuarioAtual } from '@/lib/auth/sessao'
import { ERRO_APARELHO_SESSAO } from '@/lib/widget/aparelhos'
import { criarClienteAdmin } from '@/lib/supabase/admin'
import { revogarAparelho, type RespostaDeRevogar } from '@/services/aparelhos-widget'
import { criarAparelhosRepo } from '@/services/aparelhos-widget-repo'

// Desconectar um aparelho do widget. O id de quem pede vem da sessão; o serviço confere se o aparelho é dele ou de alguém da
// família dele (só adulto), marca como revogado e encerra a sessão do widget no Supabase.
export async function revogarAparelhoAcao(aparelhoId: unknown): Promise<RespostaDeRevogar> {
  const usuario = await obterUsuarioAtual()
  if (!usuario) return { ok: false, erro: ERRO_APARELHO_SESSAO }
  const r = await revogarAparelho(criarAparelhosRepo(criarClienteAdmin()), usuario.id, aparelhoId, new Date())
  if (r.ok) revalidatePath('/seguranca/widget')
  return r
}
