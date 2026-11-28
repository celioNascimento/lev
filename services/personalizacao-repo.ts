import type { SupabaseClient } from '@supabase/supabase-js'
import type { ConfigFatura } from '@/lib/financas/fatura'
import type { RegraUsuario } from '@/lib/financas/tipos'
import type { RendaVigencia } from '@/lib/financas/validar'
import type { PersonalizacaoRepo } from './personalizacao'

// Leituras usam o cliente do USUÁRIO (RLS). Gravações usam o cliente de SERVIÇO, e só chegam
// aqui depois de obterCasaId() confirmar, pelo login da pessoa, que ela é da casa.

function falha(acao: string, erro: { message: string }): never {
  throw new Error(`Falha ao ${acao}: ${erro.message}`)
}

export async function listarRegras(db: SupabaseClient): Promise<RegraUsuario[]> {
  const { data, error } = await db.from('regras_categoria').select('grupo, trecho, transacao_id').order('criada_em', { ascending: false })
  if (error) falha('ler as regras de categoria', error)
  return (data ?? []).map((r) => ({
    grupo: String(r.grupo),
    ...(r.transacao_id ? { transacaoId: String(r.transacao_id) } : { contem: String(r.trecho) }),
  }))
}

export async function listarRenda(db: SupabaseClient): Promise<RendaVigencia[]> {
  const { data, error } = await db.from('renda_casa').select('vigente_desde, valor')
  if (error) falha('ler a renda', error)
  return (data ?? []).map((r) => ({ desde: String(r.vigente_desde), valor: Number(r.valor) }))
}

export async function listarOrcamentos(db: SupabaseClient): Promise<Record<string, number>> {
  const { data, error } = await db.from('orcamentos_categoria').select('grupo, teto')
  if (error) falha('ler os orçamentos', error)
  return Object.fromEntries((data ?? []).map((o) => [String(o.grupo), Number(o.teto)]))
}

export async function listarConfigCartao(db: SupabaseClient): Promise<ConfigFatura | null> {
  const { data, error } = await db.from('config_cartao').select('dia_fechamento, dia_vencimento').maybeSingle()
  if (error) falha('ler a configuração do cartão', error)
  if (!data) return null
  return { fechamento: data.dia_fechamento === null ? null : Number(data.dia_fechamento), vencimento: Number(data.dia_vencimento) }
}

export function criarPersonalizacaoRepo(usuarioDb: SupabaseClient, servicoDb: SupabaseClient): PersonalizacaoRepo {
  return {
    async obterCasaId() {
      // "casas" só responde a membros com segundo fator (política sou_membro_da_casa).
      const { data, error } = await usuarioDb.from('casas').select('id').limit(2)
      if (error) falha('conferir a casa', error)
      return data && data.length === 1 ? String(data[0].id) : null
    },
    async listarDescricoes() {
      const { data, error } = await usuarioDb.from('transacoes_bancarias').select('id, descricao').limit(10000)
      if (error) falha('ler as descrições', error)
      return (data ?? []).map((t) => ({ id: String(t.id), descricao: String(t.descricao) }))
    },
    async transacaoVisivel(transacaoId) {
      const { data, error } = await usuarioDb.from('transacoes_bancarias').select('id').eq('id', transacaoId).maybeSingle()
      if (error) falha('conferir a compra', error)
      return Boolean(data)
    },
    async salvarRegraTrecho(casaId, trecho, grupo) {
      const { error } = await servicoDb.from('regras_categoria').upsert({ casa_id: casaId, trecho, grupo, transacao_id: null }, { onConflict: 'casa_id,trecho' })
      if (error) falha('gravar a regra', error)
    },
    async salvarRegraTransacao(casaId, transacaoId, grupo) {
      const { error } = await servicoDb.from('regras_categoria').upsert({ casa_id: casaId, transacao_id: transacaoId, grupo, trecho: null }, { onConflict: 'transacao_id' })
      if (error) falha('gravar a correção', error)
    },
    async apagarRegraTransacao(transacaoId) {
      const { error } = await servicoDb.from('regras_categoria').delete().eq('transacao_id', transacaoId)
      if (error) falha('limpar a correção da compra', error)
    },
    async salvarRenda(casaId, desde, valor) {
      const { error } = await servicoDb.from('renda_casa').upsert({ casa_id: casaId, vigente_desde: desde, valor }, { onConflict: 'casa_id,vigente_desde' })
      if (error) falha('gravar a renda', error)
    },
    async salvarOrcamento(casaId, grupo, teto) {
      const { error } = await servicoDb.from('orcamentos_categoria').upsert({ casa_id: casaId, grupo, teto, atualizado_em: new Date().toISOString() }, { onConflict: 'casa_id,grupo' })
      if (error) falha('gravar o orçamento', error)
    },
    async salvarConfigCartao(casaId, config) {
      const { error } = await servicoDb
        .from('config_cartao')
        .upsert({ casa_id: casaId, dia_fechamento: config.fechamento, dia_vencimento: config.vencimento, atualizado_em: new Date().toISOString() }, { onConflict: 'casa_id' })
      if (error) falha('gravar a configuração do cartão', error)
    },
    async removerOrcamento(casaId, grupo) {
      const { error } = await servicoDb.from('orcamentos_categoria').delete().eq('casa_id', casaId).eq('grupo', grupo)
      if (error) falha('remover o orçamento', error)
    },
  }
}
