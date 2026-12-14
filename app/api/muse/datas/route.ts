import { diaDeHoje } from '@/lib/financas/periodo'
import { criarClienteAdmin } from '@/lib/supabase/admin'
import { criarChavesRepo } from '@/services/chaves-muse-repo'
import { lerDatasDoMuse } from '@/services/muse-leitores'
import { responderMuse } from '@/services/muse-rotas'

// Aniversários dos outros adultos e o aniversário de casamento, só leitura, para o Muse lembrar do presente e propor planos.
// Sem filhos, sem o ano e sem o aniversário de quem tem a chave. Presente oculto nunca é lido.
export const maxDuration = 30

export async function GET(request: Request) {
  const admin = criarClienteAdmin()
  return responderMuse(request, { repo: criarChavesRepo(admin), agora: () => new Date() }, async (ctx) => lerDatasDoMuse(admin, { casaId: ctx.casaId, userId: ctx.userId, hoje: diaDeHoje() }))
}
