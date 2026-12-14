import type { SupabaseClient } from '@supabase/supabase-js'
import type { PedidoDeAgenda } from '@/lib/muse/respostas'
import { criarAvisosPreferenciasRepo } from './avisos-preferencias-repo'
import { avisarLeituraDoMuse, avisarPedidoDoMuse } from './avisos-muse'
import { criarChavesRepo } from './chaves-muse-repo'
import { criarAvisadorBasicoDoServidor } from './quadro-avisos-repo'

// "O Muse propôs algo" na hora: chamado pelas rotas de pedido do Muse depois de gravar um pedido NOVO, em segundo plano (after).
// Cliente de SERVIÇO nos dois lados: o dono da chave não está logado nesta chamada. Sem as chaves de envio na Vercel, não faz nada.
export async function avisarPedidoDoMuseAgora(admin: SupabaseClient, userId: string, pedido: PedidoDeAgenda): Promise<void> {
  await avisarPedidoDoMuse(
    {
      papel: (id) => criarChavesRepo(admin).papel(id),
      preferencias: (id) => criarAvisosPreferenciasRepo(admin, admin).ler(id),
      avisar: criarAvisadorBasicoDoServidor(admin),
    },
    userId,
    pedido,
  )
}

// "O Muse enviou uma análise" na hora, depois de gravar a leitura (em segundo plano, com `after`).
export async function avisarLeituraDoMuseAgora(admin: SupabaseClient, userId: string, achados: number): Promise<void> {
  await avisarLeituraDoMuse(
    {
      papel: (id) => criarChavesRepo(admin).papel(id),
      preferencias: (id) => criarAvisosPreferenciasRepo(admin, admin).ler(id),
      avisar: criarAvisadorBasicoDoServidor(admin),
    },
    userId,
    achados,
  )
}
