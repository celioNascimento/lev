import { criarClienteAdmin } from '@/lib/supabase/admin'
import { juntarItemIds, lerConfigPluggy } from '@/lib/pluggy-config'
import { criarBancoRepo } from '@/services/banco-repo'
import { criarClientePluggy } from '@/services/pluggy/cliente'
import { sincronizarTodas } from '@/services/sincronizacao'

// Lê todos os bancos: os das variáveis da Vercel mais os já guardados em `conexoes_bancarias`, sem repetir.
// Usado pelo cron diário e pelo botão "Atualizar agora". Só grava e atualiza, nunca apaga.
export async function sincronizarTudo() {
  const config = lerConfigPluggy()
  const repo = criarBancoRepo(criarClienteAdmin())
  const guardadas = (await repo.listarConexoes()).map((c) => c.itemId)
  const itemIds = juntarItemIds(config.itemIds, guardadas)
  return sincronizarTodas({ ...config, itemIds }, (itemId) => ({ cliente: criarClientePluggy({ config: { ...config, itemId } }), repo }))
}
