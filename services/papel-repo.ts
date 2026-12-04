import type { SupabaseClient } from '@supabase/supabase-js'
import type { PapelQuadro } from '@/lib/quadro/compras'
import { contextoGestaoDaPessoa } from './familia-gestao-repo'

// O papel da pessoa na família (adulto, filho ou quadro). Se não der para saber (tabela ou função ausente, erro), devolve null:
// quem chama trata como adulto, porque o banco (RLS) é quem realmente barra o que não é dela.
export async function papelDaPessoa(db: SupabaseClient, usuarioId: string): Promise<PapelQuadro | null> {
  try {
    return (await contextoGestaoDaPessoa(db, usuarioId))?.papel ?? null
  } catch {
    return null
  }
}
