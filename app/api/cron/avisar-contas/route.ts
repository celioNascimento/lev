import { recusarSeNaoForCron } from '@/lib/auth/cron'
import { pedirAtualizacaoDosWidgets } from '@/services/widget-push'
import { diaDeHoje } from '@/lib/financas/periodo'
import { criarClienteAdmin } from '@/lib/supabase/admin'
import { enviarAvisosDeContas } from '@/services/push'
import { criarEnviador, lerConfigPush } from '@/services/push-envio'
import { criarAvisosRepo } from '@/services/push-repo'

// Chamada 1x por dia pelo cron da Vercel (vercel.json), às 8h de Brasília. Manda o aviso das contas a pagar
// para o celular de quem ligou o aviso. A Vercel envia "Authorization: Bearer <CRON_SECRET>"; sem esse segredo, recusa tudo.

export const maxDuration = 60

export async function GET(request: Request) {
  const recusa = recusarSeNaoForCron(request)
  if (recusa) return recusa

  try {
    const enviar = criarEnviador(lerConfigPush())
    const relatorio = await enviarAvisosDeContas(criarAvisosRepo(criarClienteAdmin()), enviar, diaDeHoje())
    // As contas do dia mudam o que o widget mostra: pede a releitura (melhor esforço, nunca falha a rota).
    await pedirAtualizacaoDosWidgets()
    return Response.json({ ok: true, ...relatorio })
  } catch (e) {
    // Mensagens dos nossos services não contêm segredos; mesmo assim, só o texto vai para o log.
    console.error('Falha no aviso das contas:', e instanceof Error ? e.message : 'erro desconhecido')
    return Response.json({ ok: false, erro: 'falha no aviso das contas' }, { status: 500 })
  }
}
