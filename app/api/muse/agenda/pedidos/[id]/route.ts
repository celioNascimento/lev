import { criarClienteAdmin } from '@/lib/supabase/admin'
import { criarChavesRepo } from '@/services/chaves-muse-repo'
import { lerSituacaoDoPedido } from '@/services/muse-pedidos'
import { criarPedidosRepo } from '@/services/muse-pedidos-repo'
import { responderMuse, responderPedido } from '@/services/muse-rotas'

// Situação de um pedido do Muse: pendente, confirmado, recusado ou expirado. Só pedidos da própria chave. Só chave com escopo "agenda".
export const maxDuration = 30

export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const admin = criarClienteAdmin()
  return responderMuse(request, { repo: criarChavesRepo(admin), agora: () => new Date() }, async (ctx, _p, agora) => responderPedido(await lerSituacaoDoPedido(criarPedidosRepo(admin), ctx, id, agora)), { exigeAgenda: true })
}
