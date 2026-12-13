import { diaDeHoje } from '@/lib/financas/periodo'
import { mesPedidoValido } from '@/lib/muse/respostas'
import { criarClienteAdmin } from '@/lib/supabase/admin'
import { criarChavesRepo } from '@/services/chaves-muse-repo'
import { lerOrcamentosDoMuse } from '@/services/muse-orcamento-leitores'
import { pedidoInvalido, responderMuse } from '@/services/muse-rotas'

// Orçamentos do mês por categoria e subcategoria (teto, gasto, percentual usado, restante), só leitura, para o Muse. Presente oculto nunca entra na conta.
export const maxDuration = 30

export async function GET(request: Request) {
  const admin = criarClienteAdmin()
  return responderMuse(request, { repo: criarChavesRepo(admin), agora: () => new Date() }, async (ctx, params) => {
    const pedido = params.get('mes')
    if (pedido !== null && !mesPedidoValido(pedido)) return pedidoInvalido()
    return lerOrcamentosDoMuse(admin, { casaId: ctx.casaId, mes: pedido ?? diaDeHoje().slice(0, 7) })
  })
}
