import { recusarSeNaoForCron } from '@/lib/auth/cron'
import { retencaoApaga, totalDeLinhas } from '@/lib/privacidade/retencao'
import { criarClienteAdmin } from '@/lib/supabase/admin'
import { executarRetencao } from '@/services/retencao'
import { criarRetencaoRepo } from '@/services/retencao-repo'

// Chamada uma vez por dia pelo cron da Vercel (vercel.json): limpa o que passou do prazo de guarda (lib/privacidade/retencao.ts).
// Sem LEV_RETENCAO_APAGAR=sim, só CONTA o que apagaria (modo do primeiro ciclo). Mesma autenticação dos outros crons.
// A resposta traz só contagens, nunca dado pessoal.

export const maxDuration = 60

export async function GET(request: Request) {
  const recusa = recusarSeNaoForCron(request)
  if (recusa) return recusa

  try {
    const r = await executarRetencao(criarRetencaoRepo(criarClienteAdmin()), retencaoApaga())
    return Response.json({ ok: true, apagou: r.apagou, total: totalDeLinhas(r.contagens), contagens: r.contagens })
  } catch (e) {
    console.error('Falha ao rodar a retenção:', e instanceof Error ? e.message : 'erro desconhecido')
    return Response.json({ ok: false, erro: 'falha ao executar a retenção' }, { status: 500 })
  }
}
