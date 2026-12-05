import type { SupabaseClient } from '@supabase/supabase-js'
import type { Linhas, MeusDadosRepo } from './meus-dados'

// Lê com o cliente de SERVIÇO (as tabelas pessoais não têm leitura aberta ao navegador), sempre filtrando pelo id da sessão ou pela casa pessoal dela.

function falha(acao: string, erro: { message: string }): never {
  throw new Error(`Falha ao ${acao}: ${erro.message}`)
}

export function criarMeusDadosRepo(servicoDb: SupabaseClient): MeusDadosRepo {
  return {
    async casas(usuarioId) {
      const { data: membros, error } = await servicoDb.from('casa_membros').select('casa_id').eq('user_id', usuarioId)
      if (error) falha('ler as casas', error)
      const ids = (membros ?? []).map((m) => m.casa_id as string)
      if (ids.length === 0) return { pessoalId: null, familiaIds: [] }
      const { data: casas, error: e2 } = await servicoDb.from('casas').select('id, tipo, dono_id').in('id', ids)
      if (e2) falha('ler as casas', e2)
      const lista = casas ?? []
      const pessoal = lista.find((c) => c.tipo === 'pessoal' && c.dono_id === usuarioId)
      return { pessoalId: (pessoal?.id as string | undefined) ?? null, familiaIds: lista.filter((c) => c.tipo !== 'pessoal').map((c) => c.id as string) }
    },
    async paginaDaCasa(t, casaId, de, ate) {
      let q = servicoDb.from(t.tabela).select('*').eq('casa_id', casaId)
      for (const col of t.ordem) q = q.order(col, { ascending: true })
      const { data, error } = await q.range(de, ate)
      if (error) falha(`ler ${t.tabela}`, error)
      return (data ?? []) as Linhas
    },
    async paginaDaPessoa(t, usuarioId, casaIds, de, ate) {
      // Qualquer uma das colunas apontando para a pessoa (o id vem da sessão, então não há injeção possível).
      let q = servicoDb.from(t.tabela).select('*').or(t.colunas.map((c) => `${c}.eq.${usuarioId}`).join(','))
      if (casaIds) q = q.in('casa_id', casaIds)
      for (const col of t.ordem) q = q.order(col, { ascending: true })
      const { data, error } = await q.range(de, ate)
      if (error) falha(`ler ${t.tabela}`, error)
      return (data ?? []) as Linhas
    },
    async email(usuarioId) {
      const { data, error } = await servicoDb.auth.admin.getUserById(usuarioId)
      if (error) falha('ler a conta', error)
      return data.user?.email ?? null
    },
  }
}
