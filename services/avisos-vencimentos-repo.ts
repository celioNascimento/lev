import type { SupabaseClient } from '@supabase/supabase-js'
import type { VencimentoParaAvisar } from '@/lib/veiculos/avisos-vencimentos'
import { ehTipoVencimento } from '@/lib/veiculos/vencimentos'
import { TABELA_AUSENTE } from './contas-a-pagar-repo'
import { lerCasasComAviso } from './avisos-cartao-repo'
import type { Envio } from './avisos-compromissos'
import type { AvisosVencimentosRepo } from './avisos-vencimentos'

// Cliente de SERVIÇO (cron, sem pessoa logada). Lê só a casa pedida (filtro explícito por casa_id) e nunca a CNH (mora na casa pessoal e fica fora deste grupo).

function falha(acao: string, erro: { message: string }): never {
  throw new Error(`Falha ao ${acao}: ${erro.message}`)
}

export function criarAvisosVencimentosRepo(
  db: SupabaseClient,
  base: { preferencias: AvisosVencimentosRepo['preferencias']; reservar: (envios: Envio[]) => Promise<Envio[]> },
): AvisosVencimentosRepo {
  return {
    casas: () => lerCasasComAviso(db),

    async vencimentos(casaId) {
      const { data, error } = await db
        .from('veiculo_vencimentos')
        .select('id, veiculo_id, tipo, nome, vence_em, conta_a_pagar_id, veiculos(apelido, arquivado_em)')
        .eq('casa_id', casaId)
        .neq('tipo', 'cnh')
        .not('veiculo_id', 'is', null)
        .limit(1000)
      if (error) {
        if (error.code && TABELA_AUSENTE.has(error.code)) return []
        falha('ler os vencimentos dos veículos', error)
      }
      const lista: VencimentoParaAvisar[] = []
      for (const r of data ?? []) {
        if (!ehTipoVencimento(r.tipo) || r.tipo === 'cnh') continue
        const v = r.veiculos as { apelido?: unknown; arquivado_em?: unknown } | { apelido?: unknown; arquivado_em?: unknown }[] | null
        const veiculo = Array.isArray(v) ? v[0] : v
        lista.push({
          id: String(r.id),
          veiculoId: String(r.veiculo_id),
          apelido: veiculo?.apelido ? String(veiculo.apelido) : null,
          tipo: r.tipo,
          nome: r.nome ? String(r.nome) : null,
          venceEm: String(r.vence_em),
          contaId: r.conta_a_pagar_id ? String(r.conta_a_pagar_id) : null,
          arquivado: Boolean(veiculo?.arquivado_em),
        })
      }
      return lista
    },

    preferencias: base.preferencias,
    reservar: base.reservar,
  }
}
