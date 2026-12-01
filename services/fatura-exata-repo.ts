import type { SupabaseClient } from '@supabase/supabase-js'
import type { Espaco } from '@/lib/espaco/espaco'
import { criarPersonalizacaoRepo } from './personalizacao-repo'
import type { FaturaExataRepo } from './fatura-exata'

// Leituras usam o cliente do USUÁRIO (RLS). Gravações usam o de SERVIÇO, só depois de obterCasaId().
// faturas_mes e compras_fatura têm restrição única COMPLETA, então upsert funciona aqui.

function falha(acao: string, erro: { message: string }): never {
  throw new Error(`Falha ao ${acao}: ${erro.message}`)
}

export function criarFaturaExataRepo(usuarioDb: SupabaseClient, servicoDb: SupabaseClient, espaco?: Espaco): FaturaExataRepo {
  const pers = criarPersonalizacaoRepo(usuarioDb, servicoDb, espaco)
  return {
    obterCasaId: () => pers.obterCasaId(),
    async conta(id) {
      const { data, error } = await usuarioDb.from('contas_bancarias').select('tipo, manual').eq('id', id).maybeSingle()
      if (error) falha('ler o cartão', error)
      return data ? { tipo: data.tipo === 'CREDIT' ? 'CREDIT' : 'BANK', manual: Boolean(data.manual) } : null
    },
    async transacao(id) {
      const { data, error } = await usuarioDb.from('transacoes_bancarias').select('descricao, valor, data, categoria, manual, contas_bancarias(tipo)').eq('id', id).maybeSingle()
      if (error) falha('ler a compra', error)
      if (!data) return null
      const conta = Array.isArray(data.contas_bancarias) ? data.contas_bancarias[0] : data.contas_bancarias
      if (!conta) return null
      return { descricao: String(data.descricao), valor: Number(data.valor), dataISO: String(data.data), categoria: data.categoria ? String(data.categoria) : null, contaTipo: conta.tipo === 'CREDIT' ? 'CREDIT' : 'BANK', manual: Boolean(data.manual) }
    },
    async gravarFatura(casaId, d) {
      const { error } = await servicoDb.from('faturas_mes').upsert(
        { casa_id: casaId, conta_id: d.contaId, mes: d.mes, total_app: d.total, fechamento: d.fechamento, vencimento: d.vencimento, atualizada_em: new Date().toISOString() },
        { onConflict: 'conta_id,mes' },
      )
      if (error) falha('guardar a fatura', error)
    },
    async apagarFatura(contaId, mes) {
      const { error } = await servicoDb.from('faturas_mes').delete().eq('conta_id', contaId).eq('mes', mes)
      if (error) falha('apagar a fatura digitada', error)
    },
    async gravarPaga(casaId, d) {
      const { error } = await servicoDb.from('faturas_pagas').upsert({ casa_id: casaId, conta_id: d.contaId, mes: d.mes, pago_em: d.pagoEm }, { onConflict: 'conta_id,mes' })
      if (error) falha('marcar a fatura como paga', error)
    },
    async apagarPaga(contaId, mes) {
      const { error } = await servicoDb.from('faturas_pagas').delete().eq('conta_id', contaId).eq('mes', mes)
      if (error) falha('desfazer o pagamento da fatura', error)
    },
    async gravarCompra(casaId, transacaoId, mes) {
      const { error } = await servicoDb.from('compras_fatura').upsert({ casa_id: casaId, transacao_id: transacaoId, mes }, { onConflict: 'transacao_id' })
      if (error) falha('mudar a compra de fatura', error)
    },
    async apagarCompra(transacaoId) {
      const { error } = await servicoDb.from('compras_fatura').delete().eq('transacao_id', transacaoId)
      if (error) falha('voltar a compra ao padrão', error)
    },
  }
}
