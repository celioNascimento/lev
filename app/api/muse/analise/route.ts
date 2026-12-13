import { diaDeHoje } from '@/lib/financas/periodo'
import { analiseParaOMuse } from '@/lib/muse/analise'
import { criarClienteAdmin } from '@/lib/supabase/admin'
import { lerAnaliseDaCasa } from '@/services/analises-leitor'
import { criarChavesRepo } from '@/services/chaves-muse-repo'
import { responderMuse } from '@/services/muse-rotas'

// A análise do Levia (atenção, mês contra mês, próximos 7 dias e frases), calculada por regras e igual à da tela Análises. Só leitura, sem parâmetros.
// Presente oculto, menores, veículos, projetos e investimentos nunca entram (usa os mesmos leitores do Muse).
export const maxDuration = 30

export async function GET(request: Request) {
  const admin = criarClienteAdmin()
  return responderMuse(request, { repo: criarChavesRepo(admin), agora: () => new Date() }, async (ctx) => {
    return analiseParaOMuse(await lerAnaliseDaCasa(admin, { casaId: ctx.casaId, userId: ctx.userId, hoje: diaDeHoje() }))
  })
}
