import type { SupabaseClient } from '@supabase/supabase-js'
import { parearManualBanco, type ParSuspeito } from '@/lib/financas/pares-manual-banco'
import { deslocarMes, inicioBusca, mesDeHoje } from '@/lib/financas/periodo'
import { lerLigacoes, type ConciliacaoRepo } from '@/services/conciliacao'
import { listarTransacoes } from '@/services/financas-repo'

// Mesmo alcance da Conferência.
const MESES_DA_BUSCA = 3

// Pares "à mão × banco" que parecem o mesmo gasto, nos últimos meses. Só leitura: nada se junta sozinho.
// Sem as ligações (falha ao ler) a lista sai mesmo assim; o banco recusa o que já estiver ligado na hora de juntar.
export async function paresSuspeitosDaConferencia(db: SupabaseClient, repo: ConciliacaoRepo): Promise<ParSuspeito[]> {
  const [transacoes, ligacoes] = await Promise.all([listarTransacoes(db, inicioBusca(deslocarMes(mesDeHoje(), -MESES_DA_BUSCA))), lerLigacoes(repo)])
  return parearManualBanco(transacoes, {
    recusados: ligacoes.recusados,
    bancoLigados: new Set(ligacoes.bancoLigados),
    manuaisLigados: new Set(ligacoes.manuaisLigados),
  })
}
