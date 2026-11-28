import type { SupabaseClient } from '@supabase/supabase-js'
import { criarPersonalizacaoRepo } from './personalizacao-repo'
import type { CaixaRepo } from './caixa'

// Leituras usam o cliente do USUÁRIO (RLS). Gravações usam o de SERVIÇO, só depois de obterCasaId().
// ajustes_caixa tem restrição única COMPLETA (transacao_id, tipo), então upsert funciona aqui.

function falha(acao: string, erro: { message: string }): never {
  throw new Error(`Falha ao ${acao}: ${erro.message}`)
}

export function criarCaixaRepo(usuarioDb: SupabaseClient, servicoDb: SupabaseClient): CaixaRepo {
  const pers = criarPersonalizacaoRepo(usuarioDb, servicoDb)
  return {
    obterCasaId: () => pers.obterCasaId(),
    async transacao(id) {
      const { data, error } = await usuarioDb.from('transacoes_bancarias').select('descricao, valor, data, categoria, manual, contas_bancarias(tipo)').eq('id', id).maybeSingle()
      if (error) falha('ler a movimentação', error)
      if (!data) return null
      const conta = Array.isArray(data.contas_bancarias) ? data.contas_bancarias[0] : data.contas_bancarias
      if (!conta) return null
      return { descricao: String(data.descricao), valor: Number(data.valor), dataISO: String(data.data), categoria: data.categoria ? String(data.categoria) : null, contaTipo: conta.tipo === 'CREDIT' ? 'CREDIT' : 'BANK', manual: Boolean(data.manual) }
    },
    async gravarRenda(casaId, transacaoId) {
      const { error } = await servicoDb.from('ajustes_caixa').upsert({ casa_id: casaId, transacao_id: transacaoId, tipo: 'renda', mes: null }, { onConflict: 'transacao_id,tipo' })
      if (error) falha('marcar a renda', error)
    },
    async apagarRenda(transacaoId) {
      const { error } = await servicoDb.from('ajustes_caixa').delete().eq('transacao_id', transacaoId).eq('tipo', 'renda')
      if (error) falha('desmarcar a renda', error)
    },
    async gravarMesFatura(casaId, transacaoId, mes) {
      const { error } = await servicoDb.from('ajustes_caixa').upsert({ casa_id: casaId, transacao_id: transacaoId, tipo: 'mes_fatura', mes }, { onConflict: 'transacao_id,tipo' })
      if (error) falha('guardar o mês da fatura', error)
    },
  }
}
