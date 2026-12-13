import { diaDeHoje } from '@/lib/financas/periodo'
import { mesPedidoValido } from '@/lib/muse/respostas'
import { criarClienteAdmin } from '@/lib/supabase/admin'
import { criarChavesRepo } from '@/services/chaves-muse-repo'
import { lerGastosPorCategoriaDoMuse } from '@/services/muse-orcamento-leitores'
import { pedidoInvalido, responderMuse } from '@/services/muse-rotas'

// Gasto do mês por categoria e subcategoria (só o total), só leitura, para o Muse. Sem lançamento individual, descrição, nota ou tag.
export const maxDuration = 30

export async function GET(request: Request) {
  const admin = criarClienteAdmin()
  return responderMuse(request, { repo: criarChavesRepo(admin), agora: () => new Date() }, async (ctx, params) => {
    const pedido = params.get('mes')
    if (pedido !== null && !mesPedidoValido(pedido)) return pedidoInvalido()
    return lerGastosPorCategoriaDoMuse(admin, { casaId: ctx.casaId, mes: pedido ?? diaDeHoje().slice(0, 7) })
  })
}
