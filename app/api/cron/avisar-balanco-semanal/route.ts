import { recusarSeNaoForCron } from '@/lib/auth/cron'
import { diaDeHoje } from '@/lib/financas/periodo'
import { criarClienteAdmin } from '@/lib/supabase/admin'
import { montarBalancoSemanal } from '@/services/avisos-balanco'
import { criarAvisosBalancoRepo } from '@/services/avisos-balanco-repo'
import { criarAvisosCompromissosRepo } from '@/services/avisos-compromissos-repo'
import { criarAvisadorBasicoDoServidor } from '@/services/quadro-avisos-repo'

// Chamada 1x por semana pelo cron da Vercel (vercel.json), aos domingos às 20h de Brasília: o balanço da semana (a análise do Levia) no celular dos
// adultos que ligaram o aviso. Sem as chaves VAPID, o avisador vira "sem aviso" e a rota só responde as contagens. Mesma autenticação dos outros crons.

export const maxDuration = 60

export async function GET(request: Request) {
  const recusa = recusarSeNaoForCron(request)
  if (recusa) return recusa

  try {
    const admin = criarClienteAdmin()
    const envios = criarAvisosCompromissosRepo(admin)
    const resultado = await montarBalancoSemanal(criarAvisosBalancoRepo(admin, { preferencias: envios.preferencias, reservar: envios.reservar }), diaDeHoje())
    const avisar = criarAvisadorBasicoDoServidor(admin)
    for (const a of resultado.avisos) await avisar(a.userIds, a.aviso)
    return Response.json({ ok: true, casas: resultado.casas, avisos: resultado.avisos.length })
  } catch (e) {
    console.error('Falha no balanço da semana:', e instanceof Error ? e.message : 'erro desconhecido')
    return Response.json({ ok: false, erro: 'falha no balanço da semana' }, { status: 500 })
  }
}
