import { recusarSeNaoForCron } from '@/lib/auth/cron'
import { conexaoBancariaLigada } from '@/lib/recursos'
import { sincronizarTudo } from '@/services/sincronizar-tudo'

// Chamada 1x por dia pelo cron da Vercel (vercel.json). A Vercel manda
// "Authorization: Bearer <CRON_SECRET>"; sem esse segredo configurado, a rota recusa tudo.

export const maxDuration = 60

export async function GET(request: Request) {
  const recusa = recusarSeNaoForCron(request)
  if (recusa) return recusa
  if (!conexaoBancariaLigada()) return Response.json({ ok: true, pulado: 'conexão bancária desligada' })

  try {
    const resultado = await sincronizarTudo()
    return Response.json(resultado)
  } catch (e) {
    // Mensagens dos nossos services não contêm segredos; mesmo assim, só o texto vai para o log.
    console.error('Falha na sincronização:', e instanceof Error ? e.message : 'erro desconhecido')
    return Response.json({ ok: false, erro: 'falha na sincronização' }, { status: 500 })
  }
}
