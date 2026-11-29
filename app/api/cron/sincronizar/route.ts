import { recusarSeNaoForCron } from '@/lib/auth/cron'
import { criarClienteAdmin } from '@/lib/supabase/admin'
import { juntarItemIds, lerConfigPluggy } from '@/lib/pluggy-config'
import { criarBancoRepo } from '@/services/banco-repo'
import { criarClientePluggy } from '@/services/pluggy/cliente'
import { sincronizarTodas } from '@/services/sincronizacao'

// Chamada 1x por dia pelo cron da Vercel (vercel.json). A Vercel manda
// "Authorization: Bearer <CRON_SECRET>"; sem esse segredo configurado, a rota recusa tudo.

export const maxDuration = 60

export async function GET(request: Request) {
  const recusa = recusarSeNaoForCron(request)
  if (recusa) return recusa

  try {
    const config = lerConfigPluggy()
    const repo = criarBancoRepo(criarClienteAdmin())
    // Além das conexões das variáveis da Vercel, lê as que foram conectadas pelo app.
    const guardadas = (await repo.listarConexoes()).map((c) => c.itemId)
    const itemIds = juntarItemIds(config.itemIds, guardadas)
    const resultado = await sincronizarTodas({ ...config, itemIds }, (itemId) => ({ cliente: criarClientePluggy({ config: { ...config, itemId } }), repo }))
    return Response.json(resultado)
  } catch (e) {
    // Mensagens dos nossos services não contêm segredos; mesmo assim, só o texto vai para o log.
    console.error('Falha na sincronização:', e instanceof Error ? e.message : 'erro desconhecido')
    return Response.json({ ok: false, erro: 'falha na sincronização' }, { status: 500 })
  }
}
