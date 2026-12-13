import type { SupabaseClient } from '@supabase/supabase-js'
import type { PreferenciasDeAviso } from '@/lib/quadro/avisos-compromissos'
import { TABELA_AUSENTE } from './contas-a-pagar-repo'
import type { AvisosPreferenciasRepo, ChaveDeAviso } from './avisos-preferencias'

// `leitura`: cliente com o login da pessoa (a RLS só mostra a linha dela). `escrita`: cliente de serviço (a tabela não tem
// permissão de escrita para o navegador; a ação de servidor confere quem está logado antes de chegar aqui).
// select('*'): a coluna `casa` pode ainda não existir (migration não aplicada) e isso não pode quebrar a leitura.
// Sem a tabela (migration não aplicada): lê como "sem linha" (tudo ligado) e a gravação falha com mensagem amigável na ação.
// A chave `valores` mora na coluna `mostrar_valores`; as outras têm o mesmo nome da coluna.
const COLUNA_DA_CHAVE: Record<ChaveDeAviso, string> = { contas: 'contas', compromissos: 'compromissos', casa: 'casa', cartao: 'cartao', resumo: 'resumo', valores: 'mostrar_valores' }

export function criarAvisosPreferenciasRepo(leitura: SupabaseClient, escrita: SupabaseClient): AvisosPreferenciasRepo {
  return {
    async ler(userId) {
      const { data, error } = await leitura.from('avisos_preferencias').select('*').eq('user_id', userId).maybeSingle()
      if (error) {
        if (error.code && TABELA_AUSENTE.has(error.code)) return null
        throw new Error(`Falha ao ler as preferências de aviso: ${error.message}`)
      }
      if (!data) return null
      return { contas: data.contas !== false, compromissos: data.compromissos !== false, casa: data.casa !== false, cartao: data.cartao !== false, resumo: data.resumo !== false, valores: data.mostrar_valores !== false } satisfies PreferenciasDeAviso
    },

    async gravar(userId: string, chave: ChaveDeAviso, valor: boolean) {
      // Upsert só com a chave pedida: numa linha nova as outras nascem ligadas (padrão do banco); numa existente não mudam.
      const { error } = await escrita
        .from('avisos_preferencias')
        .upsert({ user_id: userId, [COLUNA_DA_CHAVE[chave]]: valor, atualizado_em: new Date().toISOString() }, { onConflict: 'user_id' })
      if (error) throw new Error(`Falha ao gravar a preferência de aviso: ${error.message}`)
    },
  }
}
