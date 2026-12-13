import type { SupabaseClient } from '@supabase/supabase-js'
import { lerAnaliseDaCasa } from './analises-leitor'
import { lerCasasComAviso } from './avisos-cartao-repo'
import type { AvisosBalancoRepo } from './avisos-balanco'

// Cliente de SERVIÇO (cron, sem pessoa logada). A análise é a mesma da tela e da rota do Muse (lerAnaliseDaCasa): presa à casa e sem
// presente oculto, menores, veículos, projetos nem investimentos.
export function criarAvisosBalancoRepo(db: SupabaseClient, base: Pick<AvisosBalancoRepo, 'preferencias' | 'reservar'>): AvisosBalancoRepo {
  return {
    casas: () => lerCasasComAviso(db),
    analise: (casaId, userId, hoje) => lerAnaliseDaCasa(db, { casaId, userId, hoje }),
    preferencias: base.preferencias,
    reservar: base.reservar,
  }
}
