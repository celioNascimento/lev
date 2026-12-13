import { diaDeHoje } from '@/lib/financas/periodo'
import { criarClienteAdmin } from '@/lib/supabase/admin'
import { criarChavesRepo } from '@/services/chaves-muse-repo'
import { listarCriadosPeloMuse } from '@/services/muse-pedidos'
import { criarPedidosRepo } from '@/services/muse-pedidos-repo'
import { responderMuse } from '@/services/muse-rotas'

// Compromissos futuros que o próprio Muse criou (para ele escolher qual propor excluir). Só chave com escopo "agenda".
export const maxDuration = 30

export async function GET(request: Request) {
  const admin = criarClienteAdmin()
  return responderMuse(request, { repo: criarChavesRepo(admin), agora: () => new Date() }, async (ctx) => listarCriadosPeloMuse(criarPedidosRepo(admin), ctx, diaDeHoje()), { exigeAgenda: true })
}
