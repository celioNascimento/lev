import type { SupabaseClient } from '@supabase/supabase-js'
import { diaDeHoje } from '@/lib/financas/periodo'
import { avisarManutencaoDoVeiculo } from './avisos-manutencao'
import { criarAvisosManutencaoRepo } from './avisos-manutencao-repo'
import { criarAvisosCompromissosRepo } from './avisos-compromissos-repo'
import { criarAvisadorBasicoDoServidor } from './quadro-avisos-repo'

// "Manutenção perto ou atrasada" na hora: chamado depois de registrar km (leitura, abastecimento ou serviço). Roda em segundo plano
// e NUNCA derruba a ação que o chamou: qualquer falha só vai para o log. Sem o aviso ligado no celular, ou sem chaves de envio, não faz nada.
export async function avisarManutencaoAgora(admin: SupabaseClient, casaId: string, veiculoId: string, hoje: string = diaDeHoje()): Promise<void> {
  try {
    const envios = criarAvisosCompromissosRepo(admin)
    const repo = criarAvisosManutencaoRepo(admin, { preferencias: envios.preferencias, reservar: envios.reservar })
    const avisar = criarAvisadorBasicoDoServidor(admin)
    for (const s of await avisarManutencaoDoVeiculo(repo, casaId, veiculoId, hoje)) await avisar(s.userIds, s.aviso)
  } catch (e) {
    console.error('Falha no aviso de manutenção:', e instanceof Error ? e.message : 'erro desconhecido')
  }
}
