import type { SupabaseClient } from '@supabase/supabase-js'
import { codigoDaConciliacao, type Herda } from '@/lib/financas/conciliacao-erros'
import type { Espaco } from '@/lib/espaco/espaco'
import type { ConciliacaoRepo, Ligacoes } from './conciliacao'
import { criarPersonalizacaoRepo } from './personalizacao-repo'

// Leituras e conferências usam o cliente do USUÁRIO (RLS). A função do banco e a gravação da recusa usam o cliente de SERVIÇO e
// só chegam aqui depois de obterCasaId() confirmar, pelo login da pessoa, que ela é da casa (com segundo fator).

function falha(acao: string, erro: { message: string }): never {
  throw new Error(`Falha ao ${acao}: ${erro.message}`)
}

const HERDA_VAZIO: Herda = { categoria: 0, observacao: 0, tags: 0, ajustes: 0, fatura: 0, projeto: 0, veiculo: 0 }
const numero = (v: unknown): number => (typeof v === 'number' && Number.isFinite(v) ? v : 0)

function lerHerda(bruto: unknown): Herda {
  const h = (bruto && typeof bruto === 'object' ? bruto : {}) as Record<string, unknown>
  return {
    categoria: numero(h.categoria), observacao: numero(h.observacao), tags: numero(h.tags), ajustes: numero(h.ajustes),
    fatura: numero(h.fatura), projeto: numero(h.projeto), veiculo: numero(h.veiculo),
  }
}

export function criarConciliacaoRepo(usuarioDb: SupabaseClient, servicoDb: SupabaseClient, espaco?: Espaco): ConciliacaoRepo {
  const pers = criarPersonalizacaoRepo(usuarioDb, servicoDb, espaco)
  return {
    obterCasaId: () => pers.obterCasaId(),

    async parValido(casaId, manualId, bancoId) {
      const { data, error } = await usuarioDb.from('transacoes_bancarias').select('id, manual').eq('casa_id', casaId).in('id', [manualId, bancoId])
      if (error) falha('conferir os lançamentos', error)
      const linhas = data ?? []
      return linhas.some((l) => l.id === manualId && l.manual === true) && linhas.some((l) => l.id === bancoId && l.manual === false)
    },

    async consolidar(casaId, manualId, bancoId, executar) {
      const { data, error } = await servicoDb.rpc('consolidar_lancamento_manual', { p_casa: casaId, p_manual: manualId, p_banco: bancoId, p_executar: executar })
      if (error) {
        const codigo = codigoDaConciliacao(error.message)
        if (codigo) return { ok: false, codigo }
        falha('juntar os lançamentos', error)
      }
      const r = (data && typeof data === 'object' ? data : {}) as { executado?: unknown; herda?: unknown }
      return { ok: true, executado: r.executado === true, herda: r.herda ? lerHerda(r.herda) : HERDA_VAZIO }
    },

    async recusar(casaId, manualId, bancoId) {
      const { error } = await servicoDb.from('pares_recusados').upsert({ casa_id: casaId, manual_id: manualId, banco_id: bancoId }, { onConflict: 'manual_id,banco_id' })
      if (error) falha('guardar a recusa', error)
    },

    async ligacoes(casaId): Promise<Ligacoes> {
      const [recusadas, consolidados, pagamentos, origens] = await Promise.all([
        usuarioDb.from('pares_recusados').select('manual_id, banco_id').eq('casa_id', casaId),
        usuarioDb.from('lancamentos_consolidados').select('banco_id').eq('casa_id', casaId),
        usuarioDb.from('pagamentos_conta').select('transacao_id').eq('casa_id', casaId).not('transacao_id', 'is', null),
        usuarioDb.from('contas_a_pagar').select('transacao_origem_id').eq('casa_id', casaId).not('transacao_origem_id', 'is', null),
      ])
      if (recusadas.error) falha('ler os pares recusados', recusadas.error)
      if (consolidados.error) falha('ler os lançamentos juntados', consolidados.error)
      if (pagamentos.error) falha('ler os pagamentos', pagamentos.error)
      // Banco sem a coluna (antes da migration de "conta a partir do extrato") não deve derrubar a tela.
      const origensOk = origens.error && origens.error.code !== '42703' ? falha('ler as contas a pagar', origens.error) : (origens.data ?? [])
      return {
        recusados: (recusadas.data ?? []).map((r) => ({ manualId: String(r.manual_id), bancoId: String(r.banco_id) })),
        bancoLigados: (consolidados.data ?? []).map((r) => String(r.banco_id)),
        manuaisLigados: [
          ...(pagamentos.data ?? []).map((r) => String(r.transacao_id)),
          ...origensOk.map((r: { transacao_origem_id: unknown }) => String(r.transacao_origem_id)),
        ],
      }
    },
  }
}
