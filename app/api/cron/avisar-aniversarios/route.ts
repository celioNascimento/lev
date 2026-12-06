import { recusarSeNaoForCron } from '@/lib/auth/cron'
import { pedirAtualizacaoDosWidgets } from '@/services/widget-push'
import { diaDeHoje } from '@/lib/financas/periodo'
import { criarClienteAdmin } from '@/lib/supabase/admin'
import { enviarAvisosDeAniversarios } from '@/services/aniversarios-avisos'
import { criarAniversariosAvisosRepo } from '@/services/aniversarios-avisos-repo'
import { criarAvisadorDoServidor } from '@/services/quadro-avisos-repo'

// Chamada 1x por dia pelo cron da Vercel (vercel.json), às 8h de Brasília. Avisa os aniversários da família no celular
// de quem ligou o aviso. Sem as chaves VAPID, o avisador vira "sem aviso" e a rota só responde as contagens. Mesma autenticação dos outros crons.

export const maxDuration = 60

export async function GET(request: Request) {
  const recusa = recusarSeNaoForCron(request)
  if (recusa) return recusa

  try {
    const admin = criarClienteAdmin()
    const relatorio = await enviarAvisosDeAniversarios(criarAniversariosAvisosRepo(admin), criarAvisadorDoServidor(admin), diaDeHoje())
    await pedirAtualizacaoDosWidgets()
    return Response.json({ ok: true, ...relatorio })
  } catch (e) {
    console.error('Falha no aviso dos aniversários:', e instanceof Error ? e.message : 'erro desconhecido')
    return Response.json({ ok: false, erro: 'falha no aviso dos aniversários' }, { status: 500 })
  }
}
