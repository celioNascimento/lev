import { recusarSeNaoForCron } from '@/lib/auth/cron'
import { lerCredenciaisPluggy } from '@/lib/pluggy-config'
import { criarClienteAdmin } from '@/lib/supabase/admin'
import { executarVencidas, type RemoverItemNoPluggy } from '@/services/exclusao-conta-executar'
import { criarExclusaoRepo } from '@/services/exclusao-conta-repo'
import { criarClientePluggy } from '@/services/pluggy/cliente'

// Chamada uma vez por dia pelo cron da Vercel (vercel.json): conclui as exclusões de conta cuja carência de 30 dias acabou.
// Cada passo pode ser repetido, então uma falha no meio só adia a conclusão para a próxima rodada. Mesma autenticação dos outros crons.

export const maxDuration = 300

// Remove o Item no Pluggy. Sem as credenciais ou com falha, o item fica anotado no pedido para remoção manual.
const removerNoPluggy: RemoverItemNoPluggy = async (itemId) => {
  await criarClientePluggy({ config: lerCredenciaisPluggy() }).removerItem(itemId)
}

export async function GET(request: Request) {
  const recusa = recusarSeNaoForCron(request)
  if (recusa) return recusa

  try {
    const resumo = await executarVencidas(criarExclusaoRepo(criarClienteAdmin()), removerNoPluggy, new Date())
    return Response.json({ ok: resumo.falhas === 0, ...resumo }, { status: resumo.falhas === 0 ? 200 : 500 })
  } catch (e) {
    console.error('Falha ao rodar as exclusões de conta:', e instanceof Error ? e.message : 'erro desconhecido')
    return Response.json({ ok: false, erro: 'falha ao executar as exclusões' }, { status: 500 })
  }
}
