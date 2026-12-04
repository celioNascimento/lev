import type { SupabaseClient } from '@supabase/supabase-js'
import type { EscolhaBloco } from '@/lib/home/blocos'
import type { DisposicaoRepo } from './home-disposicao'

// Leitura com o cliente do USUÁRIO (RLS: só a própria linha, com 2º fator). Gravação pelo cliente de SERVIÇO, depois de conferir o login.
// Atenção: use o cliente comum (sem o filtro de espaço): esta tabela não tem casa_id.

const CHAVE = 'homeBlocos'
const tabelaAusente = (e: { code?: string }) => e.code === '42P01' || e.code === 'PGRST205'
const comoObjeto = (v: unknown): Record<string, unknown> => (typeof v === 'object' && v !== null && !Array.isArray(v) ? (v as Record<string, unknown>) : {})

export function criarDisposicaoRepo(usuarioDb: SupabaseClient, servicoDb: SupabaseClient, usuarioId: string): DisposicaoRepo {
  return {
    async ler() {
      const { data, error } = await usuarioDb.from('perfis_pessoa').select('preferencias').eq('user_id', usuarioId).maybeSingle()
      if (error) {
        if (tabelaAusente(error)) return undefined
        throw new Error(`Falha ao ler a organização da tela: ${error.message}`)
      }
      return data ? (comoObjeto(data.preferencias)[CHAVE] ?? null) : null
    },
    async gravar(escolhas) {
      // Lê o que já existe nas preferências e troca só a nossa chave: o resto (se houver) fica como está.
      const atual = await servicoDb.from('perfis_pessoa').select('preferencias').eq('user_id', usuarioId).maybeSingle()
      if (atual.error) throw new Error(`Falha ao ler o perfil: ${atual.error.message}`)
      if (!atual.data) return false
      const preferencias = comoObjeto(atual.data.preferencias)
      if (escolhas === null) delete preferencias[CHAVE]
      else preferencias[CHAVE] = escolhas.map((e: EscolhaBloco) => ({ id: e.id, ligado: e.ligado }))
      const { error } = await servicoDb.from('perfis_pessoa').update({ preferencias, atualizado_em: new Date().toISOString() }).eq('user_id', usuarioId)
      if (error) throw new Error(`Falha ao salvar a organização da tela: ${error.message}`)
      return true
    },
  }
}
