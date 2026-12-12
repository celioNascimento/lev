import { diaDeHoje } from '@/lib/financas/periodo'
import { criarClienteAdmin } from '@/lib/supabase/admin'
import { criarChavesRepo } from '@/services/chaves-muse-repo'
import { lerAtencaoDoMuse } from '@/services/muse-leitores'
import { responderMuse } from '@/services/muse-rotas'

// O que pede atenção (atrasado, hoje e os próximos 7 dias), só leitura, para o Muse. Sem pedidos de filhos, veículos nem investimentos.
export const maxDuration = 30

export async function GET(request: Request) {
  const admin = criarClienteAdmin()
  return responderMuse(request, { repo: criarChavesRepo(admin), agora: () => new Date() }, async (ctx) => lerAtencaoDoMuse(admin, { casaId: ctx.casaId, userId: ctx.userId, hoje: diaDeHoje() }))
}
