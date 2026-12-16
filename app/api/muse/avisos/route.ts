import { after } from 'next/server'
import { criarClienteAdmin } from '@/lib/supabase/admin'
import { criarChavesRepo } from '@/services/chaves-muse-repo'
import { lerAvisosDoMuse, limparAvisosAntigos } from '@/services/muse-avisos'
import { criarAvisosRepo } from '@/services/muse-avisos-repo'
import { responderMuse } from '@/services/muse-rotas'

// Avisos pendentes de compromissos para o dono da chave (docs/passagem-muse-avisos-adultos.md). Qualquer escopo.
// Só os da pessoa da chave: quem manda é a chave, nunca o pedido. O Muse marca como entregue depois (POST .../entregue).
export const maxDuration = 30

export async function GET(request: Request) {
  const admin = criarClienteAdmin()
  const repo = criarAvisosRepo(admin)
  return responderMuse(request, { repo: criarChavesRepo(admin), agora: () => new Date() }, async (ctx, _p, agora) => {
    const avisos = await lerAvisosDoMuse(repo, ctx, agora)
    // A limpeza de entregues e expirados antigos roda depois da resposta e nunca atrapalha.
    after(() => limparAvisosAntigos(repo, agora))
    return avisos
  })
}
