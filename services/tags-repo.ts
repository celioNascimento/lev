import type { SupabaseClient } from '@supabase/supabase-js'
import type { Espaco } from '@/lib/espaco/espaco'
import { criarPersonalizacaoRepo } from './personalizacao-repo'
import type { TagsRepo } from './tags'

// Leituras usam o cliente do USUÁRIO (RLS). Gravações usam o de SERVIÇO, só depois de obterCasaId().

function falha(acao: string, erro: { message: string }): never {
  throw new Error(`Falha ao ${acao}: ${erro.message}`)
}

// Violação da restrição única (mesmo nome de tag na casa).
const REPETIDA = '23505'

export function criarTagsRepo(usuarioDb: SupabaseClient, servicoDb: SupabaseClient, espaco?: Espaco): TagsRepo {
  const pers = criarPersonalizacaoRepo(usuarioDb, servicoDb, espaco)
  const campos = (d: { nome: string; foraDaMedia: boolean; inicio: string | null; fim: string | null }) => ({ nome: d.nome, fora_da_media: d.foraDaMedia, inicio: d.inicio, fim: d.fim })
  return {
    obterCasaId: () => pers.obterCasaId(),
    async tagVisivel(tagId) {
      const { data, error } = await usuarioDb.from('tags').select('id').eq('id', tagId).maybeSingle()
      if (error) falha('ler a tag', error)
      return Boolean(data)
    },
    async contarTransacoesVisiveis(ids) {
      const { data, error } = await usuarioDb.from('transacoes_bancarias').select('id').in('id', ids)
      if (error) falha('ler as movimentações', error)
      return (data ?? []).length
    },
    async criar(casaId, dados) {
      const { data, error } = await servicoDb.from('tags').insert({ casa_id: casaId, ...campos(dados) }).select('id').single()
      if (error?.code === REPETIDA) return 'nome_repetido'
      if (error || !data) falha('criar a tag', error ?? { message: 'sem resposta' })
      return { id: String(data.id) }
    },
    async atualizar(tagId, dados) {
      const { error } = await servicoDb.from('tags').update(campos(dados)).eq('id', tagId)
      if (error?.code === REPETIDA) return 'nome_repetido'
      if (error) falha('guardar a tag', error)
      return 'ok'
    },
    async apagar(tagId) {
      const { error } = await servicoDb.from('tags').delete().eq('id', tagId)
      if (error) falha('apagar a tag', error)
    },
    async marcar(casaId, tagId, transacaoIds) {
      const { error } = await servicoDb.from('tag_transacao').upsert(
        transacaoIds.map((id) => ({ tag_id: tagId, transacao_id: id, casa_id: casaId })),
        { onConflict: 'tag_id,transacao_id', ignoreDuplicates: true },
      )
      if (error) falha('marcar as compras', error)
    },
    async desmarcar(tagId, transacaoIds) {
      const { error } = await servicoDb.from('tag_transacao').delete().eq('tag_id', tagId).in('transacao_id', transacaoIds)
      if (error) falha('tirar a tag', error)
    },
  }
}
