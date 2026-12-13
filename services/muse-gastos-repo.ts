import type { SupabaseClient } from '@supabase/supabase-js'
import { diaLocal } from '@/lib/financas/classificar'
import type { GastoExistente } from '@/lib/muse/gasto-pedidos'
import type { GastosProximosRepo } from './muse-decisoes'

// Gastos já lançados perto de uma data, só para o aviso "Parece já lançado" do pedido de gasto do Muse.
// Usa o cliente do USUÁRIO (RLS), nunca o de serviço: o que está escondido dele (presente oculto) não aparece, então o aviso nunca revela um presente.
// Só olha gasto de verdade: saída de conta corrente (valor negativo) e compra de cartão (valor positivo). Entrada e estorno ficam de fora.

type Linha = { valor: number | string; data: string; contas_bancarias: { tipo: string } | { tipo: string }[] | null }

export function criarGastosProximosRepo(usuarioDb: SupabaseClient): GastosProximosRepo {
  return {
    async proximos(casaId, de, ate): Promise<GastoExistente[]> {
      const { data, error } = await usuarioDb
        .from('transacoes_bancarias')
        .select('valor, data, contas_bancarias(tipo)')
        .eq('casa_id', casaId)
        // Margem de 1 dia para cada lado: o dia é conferido depois, no fuso de São Paulo.
        .gte('data', `${de}T00:00:00-04:00`)
        .lte('data', `${ate}T23:59:59-02:00`)
        .limit(500)
      if (error) throw new Error(`Falha ao ler os gastos próximos: ${error.message}`)
      return ((data ?? []) as unknown as Linha[]).flatMap((l) => {
        const conta = Array.isArray(l.contas_bancarias) ? l.contas_bancarias[0] : l.contas_bancarias
        const valor = Number(l.valor)
        if (!conta || !Number.isFinite(valor)) return []
        const gasto = conta.tipo === 'CREDIT' ? valor > 0 : valor < 0
        const dia = diaLocal(l.data)
        return gasto && dia >= de && dia <= ate ? [{ valor, dia }] : []
      })
    },
  }
}
