import { diaDeHoje } from '@/lib/financas/periodo'
import { limiteFuturo } from '@/lib/financas/previsao'
import { categoriaPedida, valorPedido } from '@/lib/muse/orcamento'
import { mesPedidoValido } from '@/lib/muse/respostas'
import { criarClienteAdmin } from '@/lib/supabase/admin'
import { criarChavesRepo } from '@/services/chaves-muse-repo'
import { lerImpactoDoMuse } from '@/services/muse-orcamento-leitores'
import { pedidoInvalido, responderMuse } from '@/services/muse-rotas'

// "Cabe no orçamento?": o Levia calcula o impacto de um valor numa categoria; o Muse só explica. Só leitura, nada é gravado.
export const maxDuration = 30

export async function GET(request: Request) {
  const admin = criarClienteAdmin()
  return responderMuse(request, { repo: criarChavesRepo(admin), agora: () => new Date() }, async (ctx, params) => {
    const hoje = diaDeHoje()
    const categoria = categoriaPedida(params.get('categoria'))
    const valor = valorPedido(params.get('valor'))
    const pedido = params.get('mes')
    if (categoria === null || valor === null) return pedidoInvalido()
    // Mês atual por padrão; no máximo 12 meses à frente, como a previsão do app.
    if (pedido !== null && (!mesPedidoValido(pedido) || pedido > limiteFuturo(hoje.slice(0, 7)))) return pedidoInvalido()
    return lerImpactoDoMuse(admin, { casaId: ctx.casaId, hoje, categoria, valor, mes: pedido ?? hoje.slice(0, 7) })
  })
}
