'use server'

import { revalidatePath } from 'next/cache'
import { obterUsuarioAtual } from '@/lib/auth/sessao'
import { ERRO_APARELHO_SESSAO } from '@/lib/widget/aparelhos'
import { criarClienteAdmin } from '@/lib/supabase/admin'
import { revogarAparelho, type RespostaDeRevogar } from '@/services/aparelhos-widget'
import { criarAparelhosRepo } from '@/services/aparelhos-widget-repo'
import { atualizarUmAparelho, criarEnviadorOpcional, criarPushWidgetRepo } from '@/services/widget-push'
import { ehUuid } from '@/lib/widget/aparelhos'

// Desconectar um aparelho do widget. O id de quem pede vem da sessão; o serviço confere se o aparelho é dele ou de alguém da
// família dele (só adulto), marca como revogado e encerra a sessão do widget no Supabase.
export async function revogarAparelhoAcao(aparelhoId: unknown): Promise<RespostaDeRevogar> {
  const usuario = await obterUsuarioAtual()
  if (!usuario) return { ok: false, erro: ERRO_APARELHO_SESSAO }
  const admin = criarClienteAdmin()
  // O token é lido antes: se a pessoa desconecta o próprio aparelho, a linha some.
  const pushRepo = criarPushWidgetRepo(admin)
  const tokenDoAparelho = ehUuid(aparelhoId) ? await pushRepo.tokenDoAparelho(aparelhoId).catch(() => null) : null
  const r = await revogarAparelho(criarAparelhosRepo(admin), usuario.id, aparelhoId, new Date())
  if (r.ok) {
    revalidatePath('/seguranca/widget')
    // O widget desconectado relê na hora e troca para "Toque para conectar" (sem esperar os ~15 min). Melhor esforço.
    await atualizarUmAparelho(pushRepo, criarEnviadorOpcional(), tokenDoAparelho)
  }
  return r
}
