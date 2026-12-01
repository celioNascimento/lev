import type { SupabaseClient } from '@supabase/supabase-js'
import { CATEGORIA_TRANSFERENCIA_PROPRIA } from '@/lib/financas/categorias'
import type { Espaco } from '@/lib/espaco/espaco'
import { criarPersonalizacaoRepo } from './personalizacao-repo'
import type { TransferenciasRepo } from './transferencias'

// Leituras de conferência usam o cliente do USUÁRIO (RLS). Gravações usam o de SERVIÇO, só depois de obterCasaId().
// transferencias_internas tem índices únicos PARCIAIS: aqui só se cria depois de conferir que não existe (nada de upsert).

function falha(acao: string, erro: { message: string }): never {
  throw new Error(`Falha ao ${acao}: ${erro.message}`)
}

export function criarTransferenciasRepo(usuarioDb: SupabaseClient, servicoDb: SupabaseClient, espaco?: Espaco): TransferenciasRepo {
  const pers = criarPersonalizacaoRepo(usuarioDb, servicoDb, espaco)
  return {
    obterCasaId: () => pers.obterCasaId(),

    async transacao(id) {
      const { data, error } = await usuarioDb.from('transacoes_bancarias').select('descricao, valor, data, manual, contas_bancarias(tipo)').eq('id', id).maybeSingle()
      if (error) falha('ler a movimentação', error)
      if (!data) return null
      const conta = Array.isArray(data.contas_bancarias) ? data.contas_bancarias[0] : data.contas_bancarias
      if (!conta) return null
      return { descricao: String(data.descricao), valor: Number(data.valor), dataISO: String(data.data), contaTipo: conta.tipo === 'CREDIT' ? 'CREDIT' : 'BANK', manual: Boolean(data.manual) }
    },
    async contaManual(id) {
      const { data, error } = await usuarioDb.from('contas_bancarias').select('id').eq('id', id).eq('manual', true).eq('tipo', 'BANK').maybeSingle()
      if (error) falha('ler a conta', error)
      return Boolean(data)
    },
    async marca(transacaoId) {
      const { data, error } = await usuarioDb.from('transferencias_internas').select('id, contrapartida_id').eq('transacao_id', transacaoId).maybeSingle()
      if (error) falha('ler a marca', error)
      return data ? { id: String(data.id), contrapartidaId: data.contrapartida_id ? String(data.contrapartida_id) : null } : null
    },
    async pessoas() {
      const { data, error } = await usuarioDb.from('transferencias_internas').select('id, trecho').not('trecho', 'is', null)
      if (error) falha('ler as pessoas da casa', error)
      return (data ?? []).map((p) => ({ id: String(p.id), trecho: String(p.trecho) }))
    },
    async criarMarca(casaId, transacaoId) {
      const { data, error } = await servicoDb.from('transferencias_internas').insert({ casa_id: casaId, transacao_id: transacaoId }).select('id').single()
      if (error) falha('marcar a movimentação', error)
      return String(data.id)
    },
    async definirContrapartida(marcaId, contrapartidaId) {
      const { error } = await servicoDb.from('transferencias_internas').update({ contrapartida_id: contrapartidaId }).eq('id', marcaId)
      if (error) falha('ligar a entrada ao saque', error)
    },
    async criarEntradaNoDinheiro(casaId, contaId, valor, dataISO) {
      const { data, error } = await servicoDb
        .from('transacoes_bancarias')
        .insert({ casa_id: casaId, conta_id: contaId, descricao: 'Saque', valor, tipo: 'CREDIT', data: dataISO, categoria: CATEGORIA_TRANSFERENCIA_PROPRIA, manual: true })
        .select('id')
        .single()
      if (error) falha('criar a entrada no Dinheiro', error)
      return String(data.id)
    },
    async apagarMarca(marcaId) {
      const { error } = await servicoDb.from('transferencias_internas').delete().eq('id', marcaId)
      if (error) falha('desfazer a marca', error)
    },
    async apagarLancamentoManual(id) {
      const { error } = await servicoDb.from('transacoes_bancarias').delete().eq('id', id).eq('manual', true)
      if (error) falha('apagar a entrada no Dinheiro', error)
    },
    async criarPessoa(casaId, trecho) {
      const { error } = await servicoDb.from('transferencias_internas').insert({ casa_id: casaId, trecho })
      if (error?.code === '23505') return
      if (error) falha('marcar a pessoa', error)
    },
    async apagarPessoa(id) {
      const { error } = await servicoDb.from('transferencias_internas').delete().eq('id', id)
      if (error) falha('desmarcar a pessoa', error)
    },
  }
}
