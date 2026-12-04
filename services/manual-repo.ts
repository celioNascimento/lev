import type { SupabaseClient } from '@supabase/supabase-js'
import type { ManualRepo } from './manual'
import type { Espaco } from '@/lib/espaco/espaco'
import { criarPersonalizacaoRepo } from './personalizacao-repo'

// Leituras de conferência usam o cliente do USUÁRIO (RLS). Gravações usam o cliente de SERVIÇO e só chegam aqui
// depois de obterCasaId(). Toda gravação em movimentação filtra manual = true: o que veio do banco fica intocado.

function falha(acao: string, erro: { message: string }): never {
  throw new Error(`Falha ao ${acao}: ${erro.message}`)
}

export function criarManualRepo(usuarioDb: SupabaseClient, servicoDb: SupabaseClient, espaco?: Espaco): ManualRepo {
  const pers = criarPersonalizacaoRepo(usuarioDb, servicoDb, espaco)
  return {
    obterCasaId: () => pers.obterCasaId(),
    salvarRegraTransacao: (casaId, id, grupo, sub = null) => pers.salvarRegraTransacao(casaId, id, grupo, sub),
    apagarRegraTransacao: (id) => pers.apagarRegraTransacao(id),
    salvarNota: (casaId, id, nota) => pers.salvarNota(casaId, id, nota),
    removerNota: (id) => pers.removerNota(id),

    async conta(contaId) {
      const { data, error } = await usuarioDb.from('contas_bancarias').select('tipo, manual').eq('id', contaId).maybeSingle()
      if (error) falha('ler a conta', error)
      return data ? { tipo: data.tipo === 'CREDIT' ? 'CREDIT' : 'BANK', manual: Boolean(data.manual) } : null
    },
    async criarConta(casaId, nome, saldoInicial) {
      const { error } = await servicoDb.from('contas_bancarias').insert({ casa_id: casaId, tipo: 'BANK', nome, saldo: saldoInicial, manual: true, atualizada_em: new Date().toISOString() })
      if (error?.code === '23505') return 'repetida'
      if (error) falha('criar a conta', error)
      return 'ok'
    },
    async contarLancamentos(contaId) {
      const { count, error } = await usuarioDb.from('transacoes_bancarias').select('id', { count: 'exact', head: true }).eq('conta_id', contaId)
      if (error) falha('contar os lançamentos', error)
      return count ?? 0
    },
    async apagarConta(contaId) {
      const { error } = await servicoDb.from('contas_bancarias').delete().eq('id', contaId).eq('manual', true)
      if (error) falha('apagar a conta', error)
    },
    async lancamentoManual(id) {
      const { data, error } = await usuarioDb.from('transacoes_bancarias').select('id, contas_bancarias(tipo)').eq('id', id).eq('manual', true).maybeSingle()
      if (error) falha('ler o lançamento', error)
      if (!data) return null
      const conta = Array.isArray(data.contas_bancarias) ? data.contas_bancarias[0] : data.contas_bancarias
      return conta ? { contaTipo: conta.tipo === 'CREDIT' ? 'CREDIT' : 'BANK' } : null
    },
    async criarLancamento(casaId, e) {
      const { data, error } = await servicoDb
        .from('transacoes_bancarias')
        .insert({ casa_id: casaId, conta_id: e.contaId, descricao: e.descricao, valor: e.valor, tipo: e.tipo, data: e.dataISO, manual: true })
        .select('id')
        .single()
      if (error) falha('criar o lançamento', error)
      return String(data.id)
    },
    async atualizarLancamento(id, e) {
      const { error } = await servicoDb
        .from('transacoes_bancarias')
        .update({ descricao: e.descricao, valor: e.valor, tipo: e.tipo, data: e.dataISO, atualizada_em: new Date().toISOString() })
        .eq('id', id)
        .eq('manual', true)
      if (error) falha('atualizar o lançamento', error)
    },
    async apagarLancamento(id) {
      const { error } = await servicoDb.from('transacoes_bancarias').delete().eq('id', id).eq('manual', true)
      if (error) falha('apagar o lançamento', error)
    },
  }
}
