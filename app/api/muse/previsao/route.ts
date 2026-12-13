import { diaDeHoje } from '@/lib/financas/periodo'
import { mesesPedidos } from '@/lib/muse/orcamento'
import { criarClienteAdmin } from '@/lib/supabase/admin'
import { criarChavesRepo } from '@/services/chaves-muse-repo'
import { lerPrevisaoDoMuse } from '@/services/muse-orcamento-leitores'
import { pedidoInvalido, responderMuse } from '@/services/muse-rotas'

// Previsão dos próximos meses (entra, sai, sobra), só leitura, para o Muse. Projetos ficam de fora.
export const maxDuration = 30

export async function GET(request: Request) {
  const admin = criarClienteAdmin()
  return responderMuse(request, { repo: criarChavesRepo(admin), agora: () => new Date() }, async (ctx, params) => {
    const meses = mesesPedidos(params.get('meses'))
    if (meses === null) return pedidoInvalido()
    return lerPrevisaoDoMuse(admin, { casaId: ctx.casaId, hoje: diaDeHoje(), meses })
  })
}
