import { diaDeHoje } from '@/lib/financas/periodo'
import { diasPedidos } from '@/lib/muse/respostas'
import { criarClienteAdmin } from '@/lib/supabase/admin'
import { criarChavesRepo } from '@/services/chaves-muse-repo'
import { lerAgendaDoMuse } from '@/services/muse-leitores'
import { pedidoInvalido, responderMuse } from '@/services/muse-rotas'

// Compromissos, tarefas e lista de compras da família, só leitura, para o Muse. A chave vem em "Authorization: Bearer".
export const maxDuration = 30

export async function GET(request: Request) {
  const admin = criarClienteAdmin()
  return responderMuse(request, { repo: criarChavesRepo(admin), agora: () => new Date() }, async (ctx, params) => {
    const dias = diasPedidos(params.get('dias'))
    if (dias === null) return pedidoInvalido()
    return lerAgendaDoMuse(admin, { casaId: ctx.casaId, userId: ctx.userId, hoje: diaDeHoje(), dias, incluirParaOutros: true })
  })
}
