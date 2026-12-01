import type { SupabaseClient } from '@supabase/supabase-js'
import type { CasaVisivel } from '@/lib/espaco/espaco'

// Coluna `tipo` ainda não existe (migration das casas não aplicada neste banco): a casa única é a família.
const COLUNA_AUSENTE = '42703'

// As casas que o cliente enxerga. Com o login da pessoa (RLS) são as dela; com o cliente de serviço, todas.
export async function listarCasas(db: SupabaseClient): Promise<CasaVisivel[]> {
  const { data, error } = await db.from('casas').select('id, tipo')
  if (error?.code === COLUNA_AUSENTE) {
    const antiga = await db.from('casas').select('id')
    if (antiga.error) throw new Error(`Falha ao conferir a casa: ${antiga.error.message}`)
    return (antiga.data ?? []).map((c) => ({ id: String(c.id), tipo: 'familia' as const }))
  }
  if (error) throw new Error(`Falha ao conferir a casa: ${error.message}`)
  return (data ?? []).map((c) => ({ id: String(c.id), tipo: c.tipo === 'pessoal' ? ('pessoal' as const) : ('familia' as const) }))
}
