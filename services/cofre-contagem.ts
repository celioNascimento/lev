import type { SupabaseClient } from '@supabase/supabase-js'

// Quantos itens há no cofre (fora da lixeira), nas casas do espaço escolhido. Só uma contagem: não lê nem cifrado nem nada do conteúdo.
// RLS: só quem tem 2º fator e é membro da casa conta alguma coisa (sem 2º fator, volta 0; a tela inicial já exige o 2º fator).
// Tabela ausente (cofre ainda não instalado no banco): null, e o bloco mostra só o atalho.
export async function contarItensDoCofre(db: SupabaseClient): Promise<number | null> {
  const { count, error } = await db.from('cofre_itens').select('id', { count: 'exact', head: true }).is('apagado_em', null)
  if (error) {
    if (error.code === '42P01' || error.code === 'PGRST205') return null
    throw new Error(`Falha ao contar os itens do cofre: ${error.message}`)
  }
  return count ?? 0
}
