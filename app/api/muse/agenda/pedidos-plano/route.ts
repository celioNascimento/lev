import { diaDeHoje } from '@/lib/financas/periodo'
import { after } from 'next/server'
import { criarClienteAdmin } from '@/lib/supabase/admin'
import { avisarPedidoDoMuseAgora } from '@/services/avisos-muse-agora'
import { criarChavesRepo } from '@/services/chaves-muse-repo'
import { proporPlano } from '@/services/muse-pedidos'
import { criarPedidosRepo } from '@/services/muse-pedidos-repo'
import { responderMuse, responderPedido } from '@/services/muse-rotas'

// O Muse PROPÕE um plano do casal (compromisso com valor previsto) (só chave com escopo "agenda"). Nada vira compromisso nem custo sem o dono da chave confirmar no Levia.
export const maxDuration = 30

export async function POST(request: Request) {
  const admin = criarClienteAdmin()
  return responderMuse(
    request,
    { repo: criarChavesRepo(admin), agora: () => new Date() },
    async (ctx, _params, agora, corpo) => responderPedido(await proporPlano(criarPedidosRepo(admin), ctx, corpo, diaDeHoje(), agora, (p) => after(() => avisarPedidoDoMuseAgora(admin, ctx.userId, p)))),
    { exigeAgenda: true, comCorpo: true },
  )
}
