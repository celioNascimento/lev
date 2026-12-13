import { recusarSeNaoForCron } from '@/lib/auth/cron'
import { pedirAtualizacaoDosWidgets } from '@/services/widget-push'
import { diaDeHoje } from '@/lib/financas/periodo'
import { criarClienteAdmin } from '@/lib/supabase/admin'
import { enviarAvisosDeContas } from '@/services/push'
import { criarEnviador, lerConfigPush } from '@/services/push-envio'
import { criarAvisosRepo } from '@/services/push-repo'
import { montarExtrasDoResumo, type ExtrasDoResumo } from '@/services/avisos-compromissos'
import { criarAvisosCompromissosRepo } from '@/services/avisos-compromissos-repo'
import { criarAvisosCasaRepo } from '@/services/avisos-casa-repo'

// Chamada 1x por dia pelo cron da Vercel (vercel.json), às 8h de Brasília. Manda o aviso das contas a pagar
// para o celular de quem ligou o aviso. Os compromissos do dia, as tarefas e os lembretes entram no MESMO aviso (resumo da manhã); se ler os compromissos
// falhar, o aviso de contas sai como sempre saiu. A Vercel envia "Authorization: Bearer <CRON_SECRET>"; sem esse segredo, recusa tudo.

export const maxDuration = 60

export async function GET(request: Request) {
  const recusa = recusarSeNaoForCron(request)
  if (recusa) return recusa

  try {
    const enviar = criarEnviador(lerConfigPush())
    const admin = criarClienteAdmin()
    const hoje = diaDeHoje()
    let extras: ExtrasDoResumo | undefined
    try {
      extras = await montarExtrasDoResumo(criarAvisosCompromissosRepo(admin), hoje, criarAvisosCasaRepo(admin))
    } catch (e) {
      console.error('Falha ao ler os compromissos do resumo:', e instanceof Error ? e.message : 'erro desconhecido')
    }
    const relatorio = await enviarAvisosDeContas(criarAvisosRepo(admin), enviar, hoje, extras)
    // As contas do dia mudam o que o widget mostra: pede a releitura (melhor esforço, nunca falha a rota).
    await pedirAtualizacaoDosWidgets()
    return Response.json({ ok: true, ...relatorio })
  } catch (e) {
    // Mensagens dos nossos services não contêm segredos; mesmo assim, só o texto vai para o log.
    console.error('Falha no aviso das contas:', e instanceof Error ? e.message : 'erro desconhecido')
    return Response.json({ ok: false, erro: 'falha no aviso das contas' }, { status: 500 })
  }
}
