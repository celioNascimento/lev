import { after } from 'next/server'
import { lerEspacoDoPedido } from '@/lib/espaco/servidor'
import { criarClienteAdmin } from '@/lib/supabase/admin'
import { criarClienteDoEspaco } from '@/lib/supabase/leitura'
import { avisarManutencaoAgora } from '@/services/avisos-manutencao-agora'
import { criarPersonalizacaoRepo } from '@/services/personalizacao-repo'

// Chamado pelas ações que registram km (leitura, abastecimento, serviço), DEPOIS de a gravação dar certo.
// A casa vem do login e do espaço da pessoa (conferidos agora); o veículo só vale se for dessa casa (o repo filtra por casa_id e id).
// Nunca falha a ação: sem casa ou com erro, simplesmente não avisa.
export async function avisarManutencaoDepois(veiculoId: unknown): Promise<void> {
  if (typeof veiculoId !== 'string' || veiculoId === '') return
  try {
    const admin = criarClienteAdmin()
    const casaId = await criarPersonalizacaoRepo(await criarClienteDoEspaco(), admin, await lerEspacoDoPedido()).obterCasaId()
    if (!casaId) return
    after(() => avisarManutencaoAgora(admin, casaId, veiculoId))
  } catch (e) {
    console.error('Falha ao agendar o aviso de manutenção:', e instanceof Error ? e.message : 'erro desconhecido')
  }
}
