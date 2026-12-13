import type { SupabaseClient } from '@supabase/supabase-js'
import type { PapelQuadro } from '@/lib/quadro/compras'
import { TABELA_AUSENTE } from './contas-a-pagar-repo'
import { COLUNAS_LEMBRETE, COLUNAS_TAREFA, paraLembrete, paraTarefa } from './quadro-repo'
import type { AvisosCasaRepo } from './avisos-casa'
import type { LembretesDaHoraRepo } from './avisos-lembretes'

// Cliente de SERVIÇO (cron, sem pessoa logada). Tabela ausente = vazio: o aviso simplesmente não leva essa parte.

const ausente = (e: { code?: string }) => Boolean(e.code && TABELA_AUSENTE.has(e.code))
const papelDe = (p: unknown): PapelQuadro => (p === 'filho' || p === 'quadro' ? p : 'adulto')

function falha(acao: string, erro: { message: string }): never {
  throw new Error(`Falha ao ${acao}: ${erro.message}`)
}

export function criarAvisosCasaRepo(db: SupabaseClient): AvisosCasaRepo & LembretesDaHoraRepo {
  return {
    async tarefas(ate) {
      const { data, error } = await db
        .from('quadro_tarefas')
        .select(`casa_id, ${COLUNAS_TAREFA}`)
        .is('feita_em', null)
        .is('conferida_em', null)
        .lte('prazo', ate)
        .limit(5000)
      if (error) {
        if (ausente(error)) return []
        falha('ler as tarefas', error)
      }
      return ((data ?? []) as unknown as Record<string, unknown>[]).map((l) => ({ casaId: String(l.casa_id), tarefa: paraTarefa(l) }))
    },

    async lembretes(ate) {
      const { data, error } = await db
        .from('quadro_lembretes')
        .select(`casa_id, ${COLUNAS_LEMBRETE}`)
        .is('feito_em', null)
        .lte('dia', ate)
        .limit(5000)
      if (error) {
        if (ausente(error)) return []
        falha('ler os lembretes', error)
      }
      return ((data ?? []) as unknown as Record<string, unknown>[]).map((l) => ({ casaId: String(l.casa_id), lembrete: paraLembrete(l) }))
    },

    // Só os que têm hora e ainda não foram feitos, no período pedido (o cron de 5 minutos olha ontem e hoje).
    async lembretesDoPeriodo(de, ate) {
      const { data, error } = await db
        .from('quadro_lembretes')
        .select(`casa_id, ${COLUNAS_LEMBRETE}`)
        .is('feito_em', null)
        .not('hora', 'is', null)
        .gte('dia', de)
        .lte('dia', ate)
        .limit(5000)
      if (error) {
        if (ausente(error)) return []
        falha('ler os lembretes com hora', error)
      }
      return ((data ?? []) as unknown as Record<string, unknown>[]).map((l) => ({ casaId: String(l.casa_id), lembrete: paraLembrete(l) }))
    },

    async membros() {
      const { data, error } = await db.from('casa_membros').select('casa_id, user_id, papel').limit(5000)
      if (error) falha('ler os membros', error)
      return (data ?? []).map((m) => ({ casaId: String(m.casa_id), userId: String(m.user_id), papel: papelDe(m.papel) }))
    },
  }
}
