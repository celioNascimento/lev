import { criarClienteAdmin } from '@/lib/supabase/admin'
import { criarChavesRepo } from '@/services/chaves-muse-repo'
import { proporExcluirCompromisso } from '@/services/muse-pedidos'
import { criarPedidosRepo } from '@/services/muse-pedidos-repo'
import { responderMuse, responderPedido } from '@/services/muse-rotas'

// O Muse PROPÕE excluir um compromisso que ele mesmo criou (só chave com escopo "agenda"). Só vale depois da confirmação do dono da chave no Levia.
export const maxDuration = 30

export async function POST(request: Request) {
  const admin = criarClienteAdmin()
  return responderMuse(
    request,
    { repo: criarChavesRepo(admin), agora: () => new Date() },
    async (ctx, _params, agora, corpo) => responderPedido(await proporExcluirCompromisso(criarPedidosRepo(admin), ctx, corpo, agora)),
    { exigeAgenda: true, comCorpo: true },
  )
}
