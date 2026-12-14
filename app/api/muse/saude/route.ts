import { diaDeHoje } from '@/lib/financas/periodo'
import { criarClienteAdmin } from '@/lib/supabase/admin'
import { criarChavesRepo } from '@/services/chaves-muse-repo'
import { lerSaudeDoMuse } from '@/services/muse-saude-leitor'
import { responderMuse } from '@/services/muse-rotas'

// A Saúde financeira do mês (orçamentos em alerta, ritmo, reserva, peso do cartão e conferência), calculada pelo Levia como na aba Saúde. Só leitura, sem parâmetros.
// Investimentos só entram como meses de reserva; presente oculto sai antes de qualquer soma.
export const maxDuration = 30

export async function GET(request: Request) {
  const admin = criarClienteAdmin()
  return responderMuse(request, { repo: criarChavesRepo(admin), agora: () => new Date() }, async (ctx) => lerSaudeDoMuse(admin, { casaId: ctx.casaId, hoje: diaDeHoje() }))
}
