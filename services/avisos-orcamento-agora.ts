import type { SupabaseClient } from '@supabase/supabase-js'
import { diaDeHoje } from '@/lib/financas/periodo'
import { avisarEstourosDaCasa, avisarEstourosDepoisDaJanela, type AvisosOrcamentoRepo, type RelogioDaJanela } from './avisos-orcamento'
import type { AvisoSeparado } from './avisos-cartao'
import { criarAvisosOrcamentoRepo } from './avisos-orcamento-repo'
import { criarAvisosCompromissosRepo } from './avisos-compromissos-repo'
import { criarAvisadorBasicoDoServidor } from './quadro-avisos-repo'

// "Orçamento estourou" na hora: chamado depois de gravar gasto (lançamento manual, importação, correção de categoria, divisão, troca de mês)
// e depois de ler os bancos. Roda em segundo plano (a pessoa não espera) e NUNCA derruba a ação que o chamou: qualquer falha só vai para o log.
// Sem o aviso ligado no celular, ou sem chaves de envio na Vercel, não faz nada.
// Depois de uma ação da pessoa vale a janela de 2 minutos (uma conferência só para vários gastos em sequência); depois da leitura dos bancos
// não há janela, porque já é um lote.

function repoDoServidor(admin: SupabaseClient): AvisosOrcamentoRepo {
  const envios = criarAvisosCompromissosRepo(admin)
  return criarAvisosOrcamentoRepo(admin, { preferencias: envios.preferencias, reservar: envios.reservar })
}

const RELOGIO_REAL: RelogioDaJanela = {
  agora: () => Date.now(),
  esperar: (ms) => new Promise((resolve) => setTimeout(resolve, ms)),
  hoje: () => diaDeHoje(),
}

async function enviar(admin: SupabaseClient, separados: AvisoSeparado[]): Promise<void> {
  const avisar = criarAvisadorBasicoDoServidor(admin)
  for (const s of separados) await avisar(s.userIds, s.aviso)
}

// Depois de uma ação da pessoa: confere uma vez por janela de 2 minutos.
export async function avisarEstourosAgora(admin: SupabaseClient, casaId: string, relogio: RelogioDaJanela = RELOGIO_REAL): Promise<void> {
  try {
    await enviar(admin, await avisarEstourosDepoisDaJanela(repoDoServidor(admin), casaId, relogio))
  } catch (e) {
    console.error('Falha no aviso de orçamento estourado:', e instanceof Error ? e.message : 'erro desconhecido')
  }
}

// Depois de ler os bancos: confere todas as casas com aviso ligado, uma de cada vez e sem esperar janela.
export async function avisarEstourosDeTodasAsCasas(admin: SupabaseClient, hoje: string = diaDeHoje()): Promise<void> {
  try {
    const repo = repoDoServidor(admin)
    for (const c of await repo.casas()) {
      try {
        await enviar(admin, await avisarEstourosDaCasa(repo, c.casaId, hoje))
      } catch (e) {
        console.error('Falha no aviso de orçamento estourado:', e instanceof Error ? e.message : 'erro desconhecido')
      }
    }
  } catch (e) {
    console.error('Falha nos avisos de orçamento depois da leitura dos bancos:', e instanceof Error ? e.message : 'erro desconhecido')
  }
}
