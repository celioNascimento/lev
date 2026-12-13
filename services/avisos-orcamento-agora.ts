import type { SupabaseClient } from '@supabase/supabase-js'
import { diaDeHoje } from '@/lib/financas/periodo'
import { avisarEstourosDaCasa, type AvisosOrcamentoRepo } from './avisos-orcamento'
import { criarAvisosOrcamentoRepo } from './avisos-orcamento-repo'
import { criarAvisosCompromissosRepo } from './avisos-compromissos-repo'
import { criarAvisadorBasicoDoServidor } from './quadro-avisos-repo'

// "Orçamento estourou" na hora: chamado depois de gravar gasto (lançamento manual, importação) e depois de ler os bancos.
// Roda em segundo plano (a pessoa não espera) e NUNCA derruba a ação que o chamou: qualquer falha só vai para o log.
// Sem o aviso ligado no celular, ou sem chaves de envio na Vercel, não faz nada.

function repoDoServidor(admin: SupabaseClient): AvisosOrcamentoRepo {
  const envios = criarAvisosCompromissosRepo(admin)
  return criarAvisosOrcamentoRepo(admin, { preferencias: envios.preferencias, reservar: envios.reservar })
}

export async function avisarEstourosAgora(admin: SupabaseClient, casaId: string, hoje: string = diaDeHoje()): Promise<void> {
  try {
    const separados = await avisarEstourosDaCasa(repoDoServidor(admin), casaId, hoje)
    const avisar = criarAvisadorBasicoDoServidor(admin)
    for (const s of separados) await avisar(s.userIds, s.aviso)
  } catch (e) {
    console.error('Falha no aviso de orçamento estourado:', e instanceof Error ? e.message : 'erro desconhecido')
  }
}

// Depois de ler os bancos: confere todas as casas com aviso ligado, uma de cada vez.
export async function avisarEstourosDeTodasAsCasas(admin: SupabaseClient, hoje: string = diaDeHoje()): Promise<void> {
  try {
    const casas = await repoDoServidor(admin).casas()
    for (const c of casas) await avisarEstourosAgora(admin, c.casaId, hoje)
  } catch (e) {
    console.error('Falha nos avisos de orçamento depois da leitura dos bancos:', e instanceof Error ? e.message : 'erro desconhecido')
  }
}
