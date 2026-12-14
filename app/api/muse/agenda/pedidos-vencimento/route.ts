import { after } from 'next/server'
import { criarClienteAdmin } from '@/lib/supabase/admin'
import { avisarPedidoDoMuseAgora } from '@/services/avisos-muse-agora'
import { criarChavesRepo } from '@/services/chaves-muse-repo'
import { proporVencimento } from '@/services/muse-pedidos'
import { criarPedidosRepo } from '@/services/muse-pedidos-repo'
import { responderMuse, responderPedido } from '@/services/muse-rotas'

// O Muse PROPÕE renovar um vencimento (IPVA, licenciamento, seguro...) de um veículo (só chave com escopo "agenda"). Nada é gravado no veículo sem o dono da chave confirmar no Levia (docs/passagem-muse-veiculos-escrita.md).
export const maxDuration = 30

export async function POST(request: Request) {
  const admin = criarClienteAdmin()
  return responderMuse(
    request,
    { repo: criarChavesRepo(admin), agora: () => new Date() },
    async (ctx, _params, agora, corpo) => responderPedido(await proporVencimento(criarPedidosRepo(admin), ctx, corpo, agora, (p) => after(() => avisarPedidoDoMuseAgora(admin, ctx.userId, p)))),
    { exigeAgenda: true, comCorpo: true },
  )
}
