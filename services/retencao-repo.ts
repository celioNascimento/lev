import type { SupabaseClient } from '@supabase/supabase-js'
import type { ContagensDeRetencao, PrazosDeRetencao, ResultadoDeRetencao } from '@/lib/privacidade/retencao'
import type { RetencaoRepo } from './retencao'

// Cliente de SERVIÇO: a função `retencao_executar` só a chave de serviço executa e a tabela `retencao_execucoes` não tem política.
const ZERO: ContagensDeRetencao = {
  convites: 0, codigosTablet: 0, cofreLixeira: 0, tarefasConferidas: 0, pedidosDecididos: 0,
  textoPedidos: 0, provasExclusoes: 0, provasConsentimentos: 0, provasPedidos: 0,
}

export function criarRetencaoRepo(db: SupabaseClient): RetencaoRepo {
  return {
    async executar(prazos: PrazosDeRetencao, apagar: boolean): Promise<ResultadoDeRetencao> {
      const { data, error } = await db.rpc('retencao_executar', { p_prazos: prazos, p_apagar: apagar })
      if (error) throw new Error(`Falha ao executar a retenção: ${error.message}`)
      const d = (data ?? {}) as { apagou?: boolean; contagens?: Partial<ContagensDeRetencao> }
      return { apagou: d.apagou === true, contagens: { ...ZERO, ...(d.contagens ?? {}) } }
    },
  }
}
