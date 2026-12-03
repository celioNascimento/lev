import type { SupabaseClient } from '@supabase/supabase-js'
import type { PerfilRepo } from './perfil'

// Leitura com o cliente do USUÁRIO (RLS: só a própria linha, com 2º fator). Gravação pelo cliente de SERVIÇO.
// Atenção: use o cliente comum (sem o filtro de espaço): esta tabela não tem casa_id.

const tabelaAusente = (e: { code?: string }) => e.code === '42P01' || e.code === 'PGRST205'

export function criarPerfilRepo(usuarioDb: SupabaseClient, servicoDb: SupabaseClient, usuarioId: string): PerfilRepo {
  return {
    async nome() {
      const { data, error } = await usuarioDb.from('perfis_pessoa').select('nome').eq('user_id', usuarioId).maybeSingle()
      if (error) {
        if (tabelaAusente(error)) return undefined
        throw new Error(`Falha ao ler o perfil: ${error.message}`)
      }
      return data?.nome ? String(data.nome) : null
    },
    async salvarNome(nome) {
      // Só o nome: as preferências (se já existirem) ficam como estão.
      const { error } = await servicoDb.from('perfis_pessoa').upsert({ user_id: usuarioId, nome, atualizado_em: new Date().toISOString() }, { onConflict: 'user_id' })
      if (error) throw new Error(`Falha ao salvar o nome: ${error.message}`)
    },
  }
}
