import { diaDeHoje } from '@/lib/financas/periodo'
import { mesPedidoValido } from '@/lib/muse/respostas'
import { criarClienteAdmin } from '@/lib/supabase/admin'
import { criarChavesRepo } from '@/services/chaves-muse-repo'
import { lerMesDoMuse } from '@/services/muse-leitores'
import { pedidoInvalido, responderMuse } from '@/services/muse-rotas'

// Como está o mês (entrou, gastou, sobrou, fatura em aberto), só leitura, para o Muse. Presente oculto nunca entra na conta.
export const maxDuration = 30

export async function GET(request: Request) {
  const admin = criarClienteAdmin()
  return responderMuse(request, { repo: criarChavesRepo(admin), agora: () => new Date() }, async (ctx, params) => {
    const hoje = diaDeHoje()
    const pedido = params.get('mes')
    if (pedido !== null && !mesPedidoValido(pedido)) return pedidoInvalido()
    return lerMesDoMuse(admin, { casaId: ctx.casaId, mes: pedido ?? hoje.slice(0, 7), hoje })
  })
}
