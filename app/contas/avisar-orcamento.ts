import { after } from 'next/server'
import { lerEspacoDoPedido } from '@/lib/espaco/servidor'
import { criarClienteAdmin } from '@/lib/supabase/admin'
import { criarClienteDoEspaco } from '@/lib/supabase/leitura'
import { avisarEstourosAgora } from '@/services/avisos-orcamento-agora'
import { criarPersonalizacaoRepo } from '@/services/personalizacao-repo'

// Chamado pelas ações que gravam gasto (lançamento manual, importação), DEPOIS de a gravação dar certo.
// A casa vem do login e do espaço da pessoa (conferidos agora, dentro do pedido); a conferência em si roda depois da resposta.
// Nunca falha a ação: sem casa ou com erro, simplesmente não avisa.
export async function avisarOrcamentoDepois(): Promise<void> {
  try {
    const admin = criarClienteAdmin()
    const casaId = await criarPersonalizacaoRepo(await criarClienteDoEspaco(), admin, await lerEspacoDoPedido()).obterCasaId()
    if (!casaId) return
    after(() => avisarEstourosAgora(admin, casaId))
  } catch (e) {
    console.error('Falha ao agendar o aviso de orçamento:', e instanceof Error ? e.message : 'erro desconhecido')
  }
}
