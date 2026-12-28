import type { SupabaseClient } from '@supabase/supabase-js'
import { diaLocal } from '@/lib/financas/classificar'
import type { Recusa } from '@/lib/financas/contas-a-pagar-extrato'
import { comValoresDoMes, type ContaAPagar, type PagamentoConta, type Recorrencia, type ValorDoMes } from '@/lib/financas/contas-a-pagar'
import type { Espaco } from '@/lib/espaco/espaco'
import type { ContasAPagarRepo } from './contas-a-pagar'
import { criarPersonalizacaoRepo } from './personalizacao-repo'

// Leituras usam o cliente do USUÁRIO (RLS). Gravações usam o de SERVIÇO, só depois de obterCasaId().

function falha(acao: string, erro: { message: string }): never {
  throw new Error(`Falha ao ${acao}: ${erro.message}`)
}

// Enquanto a migration não foi aplicada as tabelas não existem: a tela abre vazia em vez de quebrar.
export const TABELA_AUSENTE = new Set(['42P01', 'PGRST205'])

// Sem as colunas novas (no_cartao, transacao_origem_id): para ler enquanto a migration "da saída" ainda não foi aplicada.
const COLUNAS_ANTIGAS = 'id, casa_id, nome, grupo, sub, recorrencia, dia, mes, data_avulsa, valor_estimado, inicio, fim'
const COLUNA_AUSENTE = '42703'

export const COLUNAS = 'id, casa_id, nome, grupo, sub, recorrencia, dia, mes, data_avulsa, valor_estimado, inicio, fim, no_cartao, transacao_origem_id'

export type Linha = {
  id: unknown; casa_id: unknown; nome: unknown; grupo: unknown; sub: unknown; recorrencia: unknown
  dia: unknown; mes: unknown; data_avulsa: unknown; valor_estimado: unknown; inicio: unknown; fim: unknown
  no_cartao: unknown; transacao_origem_id: unknown
}

export function paraConta(l: Linha): ContaAPagar & { casaId: string } {
  return {
    id: String(l.id),
    casaId: String(l.casa_id),
    nome: String(l.nome),
    grupo: String(l.grupo),
    sub: l.sub === null ? null : String(l.sub),
    recorrencia: String(l.recorrencia) as Recorrencia,
    dia: l.dia === null ? null : Number(l.dia),
    mes: l.mes === null ? null : Number(l.mes),
    dataAvulsa: l.data_avulsa === null ? null : String(l.data_avulsa),
    valorEstimado: Number(l.valor_estimado),
    inicio: String(l.inicio),
    fim: l.fim === null ? null : String(l.fim),
    noCartao: l.no_cartao === true,
    transacaoOrigemId: l.transacao_origem_id === null || l.transacao_origem_id === undefined ? null : String(l.transacao_origem_id),
  }
}

export type LinhaPagamento = { conta_id: unknown; competencia: unknown; valor_real: unknown; pago_em: unknown; forma: unknown; transacao_id: unknown }

export const paraPagamento = (l: LinhaPagamento): PagamentoConta => ({
  contaId: String(l.conta_id),
  competencia: String(l.competencia),
  valorReal: Number(l.valor_real),
  pagoEm: String(l.pago_em),
  forma: l.forma === 'dinheiro' ? 'dinheiro' : 'banco',
  transacaoId: l.transacao_id === null ? null : String(l.transacao_id),
})

// Valores ajustados mês a mês ("Valor deste mês"). Sem a tabela (migration não aplicada), nenhum mês tem ajuste e vale o estimado.
export async function listarValoresDoMes(db: SupabaseClient): Promise<ValorDoMes[]> {
  const { data, error } = await db.from('contas_a_pagar_valores').select('conta_id, competencia, valor').limit(5000)
  if (error) {
    if (error.code && TABELA_AUSENTE.has(error.code)) return []
    falha('ler os valores do mês das contas', error)
  }
  return (data ?? []).map((l) => ({ contaId: String(l.conta_id), competencia: String(l.competencia), valor: Number(l.valor) }))
}

// As contas já vêm com os valores ajustados de cada mês, para toda tela (e o Muse e o Claude) somar o mesmo valor.
export async function listarContasAPagar(db: SupabaseClient): Promise<ContaAPagar[]> {
  const [contas, valores] = await Promise.all([lerContasAPagar(db), listarValoresDoMes(db)])
  return comValoresDoMes(contas, valores)
}

async function lerContasAPagar(db: SupabaseClient): Promise<ContaAPagar[]> {
  let { data, error } = await db.from('contas_a_pagar').select(COLUNAS).limit(1000)
  if (error?.code === COLUNA_AUSENTE) ({ data, error } = await db.from('contas_a_pagar').select(COLUNAS_ANTIGAS).limit(1000) as unknown as { data: typeof data; error: typeof error })
  if (error) {
    if (error.code && TABELA_AUSENTE.has(error.code)) return []
    falha('ler as contas a pagar', error)
  }
  return (data ?? []).map((l) => {
    const conta: Partial<ReturnType<typeof paraConta>> = paraConta(l)
    delete conta.casaId
    return conta as ContaAPagar
  })
}

export async function listarPagamentosConta(db: SupabaseClient): Promise<PagamentoConta[]> {
  const { data, error } = await db.from('pagamentos_conta').select('conta_id, competencia, valor_real, pago_em, forma, transacao_id').limit(5000)
  if (error) {
    if (error.code && TABELA_AUSENTE.has(error.code)) return []
    falha('ler os pagamentos das contas', error)
  }
  return (data ?? []).map(paraPagamento)
}

// Sugestões que a pessoa recusou. Sem a tabela (migration não aplicada), é como se nenhuma tivesse sido recusada.
export async function listarSugestoesRecusadas(db: SupabaseClient): Promise<Recusa[]> {
  const { data, error } = await db.from('sugestoes_recusadas').select('conta_id, competencia, transacao_id').limit(5000)
  if (error) {
    if (error.code && TABELA_AUSENTE.has(error.code)) return []
    falha('ler as sugestões recusadas', error)
  }
  return (data ?? []).map((l) => ({ contaId: String(l.conta_id), competencia: String(l.competencia), transacaoId: String(l.transacao_id) }))
}

// Contas manuais correntes (onde cai o gasto pago em dinheiro).
export async function listarContasManuais(db: SupabaseClient): Promise<{ id: string; nome: string }[]> {
  const { data, error } = await db.from('contas_bancarias').select('id, nome').eq('manual', true).eq('tipo', 'BANK').order('nome')
  if (error) falha('ler as contas manuais', error)
  return (data ?? []).map((c) => ({ id: String(c.id), nome: String(c.nome) }))
}

export function criarContasAPagarRepo(usuarioDb: SupabaseClient, servicoDb: SupabaseClient, espaco?: Espaco): ContasAPagarRepo {
  const pers = criarPersonalizacaoRepo(usuarioDb, servicoDb, espaco)
  return {
    obterCasaId: () => pers.obterCasaId(),
    async conta(id) {
      const { data, error } = await usuarioDb.from('contas_a_pagar').select(COLUNAS).eq('id', id).maybeSingle()
      if (error) falha('ler a conta', error)
      return data ? paraConta(data) : null
    },
    async criar(casaId, n) {
      const { data, error } = await servicoDb
        .from('contas_a_pagar')
        .insert({
          casa_id: casaId, nome: n.nome, grupo: n.grupo, sub: n.sub, recorrencia: n.recorrencia, dia: n.dia, mes: n.mes,
          data_avulsa: n.dataAvulsa, valor_estimado: n.valorEstimado, inicio: n.inicio, no_cartao: n.noCartao, transacao_origem_id: n.transacaoOrigemId,
        })
        .select('id')
        .single()
      if (error) falha('criar a conta', error)
      return String(data.id)
    },
    async editar(id, c) {
      const { error } = await servicoDb.from('contas_a_pagar').update({ nome: c.nome, grupo: c.grupo, sub: c.sub, valor_estimado: c.valorEstimado }).eq('id', id)
      if (error) falha('editar a conta', error)
    },
    async encerrar(id, fim) {
      const { error } = await servicoDb.from('contas_a_pagar').update({ fim }).eq('id', id)
      if (error) falha('encerrar a conta', error)
    },
    async excluir(id) {
      const { error } = await servicoDb.from('contas_a_pagar').delete().eq('id', id)
      if (error) falha('excluir a conta', error)
    },
    async pagamento(contaId, competencia) {
      const { data, error } = await usuarioDb.from('pagamentos_conta').select('conta_id, competencia, valor_real, pago_em, forma, transacao_id').eq('conta_id', contaId).eq('competencia', competencia).maybeSingle()
      if (error) falha('ler o pagamento', error)
      return data ? paraPagamento(data) : null
    },
    async salvarPagamento(casaId, p) {
      const { error } = await servicoDb.from('pagamentos_conta').insert({
        conta_id: p.contaId, casa_id: casaId, competencia: p.competencia, valor_real: p.valorReal, pago_em: p.pagoEm, forma: p.forma, transacao_id: p.transacaoId,
      })
      if (error) falha('gravar o pagamento', error)
    },
    async apagarPagamento(contaId, competencia) {
      const { error } = await servicoDb.from('pagamentos_conta').delete().eq('conta_id', contaId).eq('competencia', competencia)
      if (error) falha('apagar o pagamento', error)
    },
    async valorDoMes(contaId, competencia) {
      const { data, error } = await usuarioDb.from('contas_a_pagar_valores').select('valor').eq('conta_id', contaId).eq('competencia', competencia).maybeSingle()
      if (error) {
        if (error.code && TABELA_AUSENTE.has(error.code)) return null
        falha('ler o valor do mês', error)
      }
      return data ? Number(data.valor) : null
    },
    async salvarValorDoMes(casaId, contaId, competencia, valor) {
      const { error } = await servicoDb
        .from('contas_a_pagar_valores')
        .upsert({ casa_id: casaId, conta_id: contaId, competencia, valor, atualizado_em: new Date().toISOString() }, { onConflict: 'conta_id,competencia' })
      if (error) falha('gravar o valor do mês', error)
    },
    async apagarValorDoMes(contaId, competencia) {
      const { error } = await servicoDb.from('contas_a_pagar_valores').delete().eq('conta_id', contaId).eq('competencia', competencia)
      if (error) falha('voltar ao valor estimado', error)
    },
    async saidaDoExtrato(transacaoId) {
      const { data, error } = await usuarioDb.from('transacoes_bancarias').select('valor, tipo, data, manual, contas_bancarias(tipo)').eq('id', transacaoId).maybeSingle()
      if (error) falha('ler a movimentação', error)
      if (!data || data.manual || data.tipo !== 'DEBIT') return null
      const conta = Array.isArray(data.contas_bancarias) ? data.contas_bancarias[0] : data.contas_bancarias
      if (conta?.tipo !== 'BANK') return null
      return { valor: Math.round(Math.abs(Number(data.valor)) * 100) / 100, dia: diaLocal(String(data.data)) }
    },
    async lancamentoDaSaida(transacaoId) {
      const { data, error } = await usuarioDb.from('transacoes_bancarias').select('id, valor, tipo, data, manual, contas_bancarias(tipo, casa_id)').eq('id', transacaoId).maybeSingle()
      if (error) falha('ler a movimentação', error)
      if (!data || data.tipo !== 'DEBIT') return null
      const conta = Array.isArray(data.contas_bancarias) ? data.contas_bancarias[0] : data.contas_bancarias
      if (conta?.tipo !== 'BANK' && conta?.tipo !== 'CREDIT') return null
      const tipo = conta.tipo === 'CREDIT' ? 'cartao' : data.manual ? 'manual' : 'corrente'
      return { id: String(data.id), tipo, valor: Math.round(Math.abs(Number(data.valor)) * 100) / 100, dia: diaLocal(String(data.data)), casaId: String(conta.casa_id) }
    },
    async origemJaUsada(transacaoId) {
      const { count, error } = await usuarioDb.from('contas_a_pagar').select('id', { count: 'exact', head: true }).eq('transacao_origem_id', transacaoId)
      if (error) falha('conferir a origem da conta', error)
      return (count ?? 0) > 0
    },
    async transacaoJaLigada(transacaoId) {
      const { count, error } = await usuarioDb.from('pagamentos_conta').select('conta_id', { count: 'exact', head: true }).eq('transacao_id', transacaoId)
      if (error) falha('conferir o vínculo da movimentação', error)
      return (count ?? 0) > 0
    },
    async trocarPorExtrato(contaId, competencia, p) {
      const { error } = await servicoDb
        .from('pagamentos_conta')
        .update({ forma: 'banco', valor_real: p.valorReal, pago_em: p.pagoEm, transacao_id: p.transacaoId })
        .eq('conta_id', contaId)
        .eq('competencia', competencia)
      if (error) falha('trocar o pagamento pelo do extrato', error)
    },
    async recusar(casaId, contaId, competencia, transacaoId) {
      const { error } = await servicoDb
        .from('sugestoes_recusadas')
        .upsert({ casa_id: casaId, conta_id: contaId, competencia, transacao_id: transacaoId, recusada_em: new Date().toISOString() }, { onConflict: 'conta_id,competencia,transacao_id' })
      if (error) falha('guardar a recusa', error)
    },
    async contaDinheiro(casaId, preferidaId) {
      const { data, error } = await servicoDb.from('contas_bancarias').select('id').eq('casa_id', casaId).eq('manual', true).eq('tipo', 'BANK').order('nome')
      if (error) falha('ler as contas manuais', error)
      const ids = (data ?? []).map((c) => String(c.id))
      if (preferidaId && ids.includes(preferidaId)) return preferidaId
      if (ids[0]) return ids[0]
      const nova = await servicoDb
        .from('contas_bancarias')
        .insert({ casa_id: casaId, tipo: 'BANK', nome: 'Dinheiro', saldo: 0, manual: true, atualizada_em: new Date().toISOString() })
        .select('id')
        .single()
      if (nova.error) falha('criar a conta Dinheiro', nova.error)
      return String(nova.data.id)
    },
  }
}
