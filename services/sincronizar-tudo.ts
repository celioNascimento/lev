import { criarClienteAdmin } from '@/lib/supabase/admin'
import { semPausadas } from '@/lib/legal/open-finance'
import { juntarItemIds, lerConfigPluggy } from '@/lib/pluggy-config'
import { criarBancoRepo } from '@/services/banco-repo'
import { criarClientePluggy } from '@/services/pluggy/cliente'
import { sincronizarTodas } from '@/services/sincronizacao'

// Lê todos os bancos: os das variáveis da Vercel mais os já guardados em `conexoes_bancarias`, sem repetir.
// Usado pelo cron diário e pelo botão "Atualizar agora". Só grava e atualiza, nunca apaga. Pula as conexões pausadas.
export async function sincronizarTudo() {
  const config = lerConfigPluggy()
  const repo = criarBancoRepo(criarClienteAdmin())
  const guardadas = (await repo.listarConexoes()).map((c) => c.itemId)
  // Conexão com a leitura pausada (consentimento do Open Finance retirado) não é lida, nem a que vem das variáveis da Vercel.
  const itemIds = semPausadas(juntarItemIds(config.itemIds, guardadas), await repo.listarPausadas())
  return sincronizarTodas({ ...config, itemIds }, (itemId) => ({ cliente: criarClientePluggy({ config: { ...config, itemId } }), repo }))
}
