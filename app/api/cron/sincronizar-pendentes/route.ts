import { recusarSeNaoForCron } from '@/lib/auth/cron'
import { pedirAtualizacaoDosWidgets } from '@/services/widget-push'
import { conexaoBancariaLigada } from '@/lib/recursos'
import { criarClienteAdmin } from '@/lib/supabase/admin'
import { semPausadas } from '@/lib/legal/open-finance'
import { lerConfigPluggy } from '@/lib/pluggy-config'
import { itensPendentes } from '@/lib/pluggy-pendentes'
import { criarBancoRepo } from '@/services/banco-repo'
import { criarClientePluggy } from '@/services/pluggy/cliente'
import { sincronizarTodas } from '@/services/sincronizacao'

// Chamada a cada 10 minutos pelo cron da Vercel (vercel.json), só para conexões que ainda não tiveram
// a primeira leitura (recém-conectadas, com o Pluggy ainda lendo o banco). Sem pendentes, não chama o Pluggy.
// Cada tentativa só grava ou atualiza e nunca apaga, então repetir é seguro. Mesma autenticação do cron diário.

export const maxDuration = 300

export async function GET(request: Request) {
  const recusa = recusarSeNaoForCron(request)
  if (recusa) return recusa
  if (!conexaoBancariaLigada()) return Response.json({ ok: true, pulado: 'conexão bancária desligada' })

  try {
    const config = lerConfigPluggy()
    const repo = criarBancoRepo(criarClienteAdmin())
    const pendentes = semPausadas(itensPendentes(config.itemIds, await repo.listarConexoes()), await repo.listarPausadas())
    if (pendentes.length === 0) return Response.json({ ok: true, pendentes: 0 })
    const resultado = await sincronizarTodas({ ...config, itemIds: pendentes }, (itemId) => ({ cliente: criarClientePluggy({ config: { ...config, itemId } }), repo }))
    await pedirAtualizacaoDosWidgets()
    return Response.json({ pendentes: pendentes.length, ...resultado })
  } catch (e) {
    console.error('Falha na sincronização das pendentes:', e instanceof Error ? e.message : 'erro desconhecido')
    return Response.json({ ok: false, erro: 'falha na sincronização' }, { status: 500 })
  }
}
