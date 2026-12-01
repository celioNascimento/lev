import type { SupabaseClient } from '@supabase/supabase-js'
import { describe, expect, it } from 'vitest'
import { criarBancoRepo } from './banco-repo'

// Cliente falso: `conexoes_bancarias` (conexão já guardada ou não) e `casas`.
function clienteFalso(opcoes: { conexao?: { casa_id: string } | null; casas: { id: string; tipo: string }[] }) {
  return {
    from: (tabela: string) => {
      if (tabela === 'conexoes_bancarias') {
        const c: Record<string, unknown> = {}
        c.select = () => c
        c.eq = () => c
        c.maybeSingle = () => Promise.resolve({ data: opcoes.conexao ?? null, error: null })
        return c
      }
      return { select: () => Promise.resolve({ data: opcoes.casas, error: null }) }
    },
  } as unknown as SupabaseClient
}

describe('criarBancoRepo.obterCasaId', () => {
  it('conexão que já existe fica na casa em que está', async () => {
    const db = clienteFalso({ conexao: { casa_id: 'casa-pessoal' }, casas: [] })
    expect(await criarBancoRepo(db).obterCasaId('item-1')).toBe('casa-pessoal')
  })
  it('conexão nova, sem ninguém na frente, vai para a família (ignora casas pessoais)', async () => {
    const db = clienteFalso({
      casas: [
        { id: 'pessoal-a', tipo: 'pessoal' },
        { id: 'familia', tipo: 'familia' },
        { id: 'pessoal-b', tipo: 'pessoal' },
      ],
    })
    expect(await criarBancoRepo(db).obterCasaId('item-novo')).toBe('familia')
  })
  it('sem uma família única, recusa em vez de adivinhar', async () => {
    const db = clienteFalso({ casas: [{ id: 'pessoal-a', tipo: 'pessoal' }] })
    await expect(criarBancoRepo(db).obterCasaId('item-novo')).rejects.toThrow(/casa de família/)
  })
})
