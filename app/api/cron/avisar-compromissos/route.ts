import { recusarSeNaoForCron } from '@/lib/auth/cron'
import { agoraEmBrasilia } from '@/lib/quadro/avisos-compromissos'
import { criarClienteAdmin } from '@/lib/supabase/admin'
import { criarAvisosCasaRepo } from '@/services/avisos-casa-repo'
import { enviarAvisosDeCompromissos } from '@/services/avisos-compromissos'
import { criarAvisosCompromissosRepo } from '@/services/avisos-compromissos-repo'
import { enviarAvisosDeLembretes } from '@/services/avisos-lembretes'
import { criarAvisadorDoServidor } from '@/services/quadro-avisos-repo'

// Chamada a cada 5 minutos pelo cron da Vercel (vercel.json). Avisa no celular: compromissos ("1 hora antes" e a véspera das 20h) e lembretes na hora marcada.
// O resumo das 8h NÃO passa por aqui: vai junto com o aviso de contas (/api/cron/avisar-contas). Sem as chaves VAPID, o avisador
// vira "sem aviso" e a rota só responde as contagens. Mesma autenticação dos outros crons (Authorization: Bearer <CRON_SECRET>).

export const maxDuration = 60

export async function GET(request: Request) {
  const recusa = recusarSeNaoForCron(request)
  if (recusa) return recusa

  try {
    const admin = criarClienteAdmin()
    const agora = agoraEmBrasilia()
    const envios = criarAvisosCompromissosRepo(admin)
    const avisar = criarAvisadorDoServidor(admin)
    const relatorio = await enviarAvisosDeCompromissos(envios, avisar, agora)
    // O lembrete na hora marcada nunca derruba o aviso dos compromissos (e vice-versa).
    let lembretes = 0
    try {
      lembretes = await enviarAvisosDeLembretes(envios, criarAvisosCasaRepo(admin), avisar, agora)
    } catch (e) {
      console.error('Falha no aviso dos lembretes:', e instanceof Error ? e.message : 'erro desconhecido')
    }
    return Response.json({ ok: true, ...relatorio, lembretes })
  } catch (e) {
    console.error('Falha no aviso dos compromissos:', e instanceof Error ? e.message : 'erro desconhecido')
    return Response.json({ ok: false, erro: 'falha no aviso dos compromissos' }, { status: 500 })
  }
}
