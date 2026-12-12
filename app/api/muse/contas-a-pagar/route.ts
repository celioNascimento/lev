import { diaDeHoje } from '@/lib/financas/periodo'
import { mesPedidoValido } from '@/lib/muse/respostas'
import { criarClienteAdmin } from '@/lib/supabase/admin'
import { criarChavesRepo } from '@/services/chaves-muse-repo'
import { lerContasDoMuse } from '@/services/muse-leitores'
import { pedidoInvalido, responderMuse } from '@/services/muse-rotas'

// Contas a pagar do mês, só leitura, para o Muse (agente da Meta). A chave vem em "Authorization: Bearer"; ver services/muse-rotas.ts.
export const maxDuration = 30

export async function GET(request: Request) {
  const admin = criarClienteAdmin()
  return responderMuse(request, { repo: criarChavesRepo(admin), agora: () => new Date() }, async (ctx, params) => {
    const hoje = diaDeHoje()
    const pedido = params.get('mes')
    if (pedido !== null && !mesPedidoValido(pedido)) return pedidoInvalido()
    return lerContasDoMuse(admin, { casaId: ctx.casaId, mes: pedido ?? hoje.slice(0, 7), hoje })
  })
}
