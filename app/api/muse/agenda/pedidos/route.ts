import { diaDeHoje } from '@/lib/financas/periodo'
import { criarClienteAdmin } from '@/lib/supabase/admin'
import { criarChavesRepo } from '@/services/chaves-muse-repo'
import { proporCriarCompromisso } from '@/services/muse-pedidos'
import { criarPedidosRepo } from '@/services/muse-pedidos-repo'
import { responderMuse, responderPedido } from '@/services/muse-rotas'

// O Muse PROPÕE criar um compromisso (só chave com escopo "agenda"). Nada entra na agenda sem o dono da chave confirmar no Levia.
export const maxDuration = 30

export async function POST(request: Request) {
  const admin = criarClienteAdmin()
  return responderMuse(
    request,
    { repo: criarChavesRepo(admin), agora: () => new Date() },
    async (ctx, _params, agora, corpo) => responderPedido(await proporCriarCompromisso(criarPedidosRepo(admin), ctx, corpo, diaDeHoje(), agora)),
    { exigeAgenda: true, comCorpo: true },
  )
}
