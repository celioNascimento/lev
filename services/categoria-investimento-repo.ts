import type { SupabaseClient } from '@supabase/supabase-js'
import type { Espaco } from '@/lib/espaco/espaco'
import { criarPersonalizacaoRepo } from './personalizacao-repo'
import type { CategoriaInvestimentoRepo } from './categoria-investimento'

// Leituras usam o cliente do USUÁRIO (RLS). Gravações usam o de SERVIÇO, só depois de obterCasaId().
// categoria_investimento tem restrição única COMPLETA (investimento_id), então upsert funciona aqui.

function falha(acao: string, erro: { message: string }): never {
  throw new Error(`Falha ao ${acao}: ${erro.message}`)
}

export function criarCategoriaInvestimentoRepo(usuarioDb: SupabaseClient, servicoDb: SupabaseClient, espaco?: Espaco): CategoriaInvestimentoRepo {
  const pers = criarPersonalizacaoRepo(usuarioDb, servicoDb, espaco)
  return {
    obterCasaId: () => pers.obterCasaId(),
    async contarVisiveis(ids) {
      const { data, error } = await usuarioDb.from('investimentos').select('id').in('id', ids)
      if (error) falha('ler os investimentos', error)
      return (data ?? []).length
    },
    async gravar(casaId, ids, categoria) {
      const agora = new Date().toISOString()
      const { error } = await servicoDb.from('categoria_investimento').upsert(
        ids.map((id) => ({ casa_id: casaId, investimento_id: id, categoria, atualizada_em: agora })),
        { onConflict: 'investimento_id' },
      )
      if (error) falha('guardar a categoria', error)
    },
    async apagar(ids) {
      const { error } = await servicoDb.from('categoria_investimento').delete().in('investimento_id', ids)
      if (error) falha('tirar a categoria', error)
    },
  }
}
