import type { SupabaseClient } from '@supabase/supabase-js'
import type { FonteAtencao } from '@/lib/home/atencao'
import type { FaixaRepo } from './home-faixa'

// Leitura com o cliente do USUÁRIO (RLS: só a própria linha, com 2º fator). Gravação pelo cliente de SERVIÇO, depois de conferir o login.
// Atenção: use o cliente comum (sem o filtro de espaço): esta tabela não tem casa_id.

const CHAVE = 'homeFaixaFora'
const tabelaAusente = (e: { code?: string }) => e.code === '42P01' || e.code === 'PGRST205'
const comoObjeto = (v: unknown): Record<string, unknown> => (typeof v === 'object' && v !== null && !Array.isArray(v) ? (v as Record<string, unknown>) : {})

export function criarFaixaRepo(usuarioDb: SupabaseClient, servicoDb: SupabaseClient, usuarioId: string): FaixaRepo {
  return {
    async ler() {
      const { data, error } = await usuarioDb.from('perfis_pessoa').select('preferencias').eq('user_id', usuarioId).maybeSingle()
      if (error) {
        if (tabelaAusente(error)) return undefined
        throw new Error(`Falha ao ler a faixa de urgência: ${error.message}`)
      }
      return data ? (comoObjeto(data.preferencias)[CHAVE] ?? null) : null
    },
    async gravar(fora: FonteAtencao[]) {
      // Lê o que já existe nas preferências e troca só a nossa chave: o resto (inclusive os blocos da tela) fica como está.
      const atual = await servicoDb.from('perfis_pessoa').select('preferencias').eq('user_id', usuarioId).maybeSingle()
      if (atual.error) throw new Error(`Falha ao ler o perfil: ${atual.error.message}`)
      if (!atual.data) return false
      const preferencias = comoObjeto(atual.data.preferencias)
      if (fora.length === 0) delete preferencias[CHAVE]
      else preferencias[CHAVE] = [...fora]
      const { error } = await servicoDb.from('perfis_pessoa').update({ preferencias, atualizado_em: new Date().toISOString() }).eq('user_id', usuarioId)
      if (error) throw new Error(`Falha ao salvar a faixa de urgência: ${error.message}`)
      return true
    },
  }
}
