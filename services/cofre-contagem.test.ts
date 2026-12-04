import { describe, expect, it } from 'vitest'
import type { SupabaseClient } from '@supabase/supabase-js'
import { contarItensDoCofre } from './cofre-contagem'

// Cliente falso: guarda o que foi pedido e devolve a resposta combinada.
function dbCom(resposta: { count: number | null; error: { code?: string; message: string } | null }) {
  const chamadas: string[] = []
  const db = {
    from: (t: string) => {
      chamadas.push(`from:${t}`)
      return {
        select: (cols: string, op: unknown) => {
          chamadas.push(`select:${cols}:${JSON.stringify(op)}`)
          return { is: async (c: string, v: unknown) => { chamadas.push(`is:${c}:${v}`); return resposta } }
        },
      }
    },
  } as unknown as SupabaseClient
  return { db, chamadas }
}

describe('contarItensDoCofre', () => {
  it('só conta (sem ler conteúdo) e deixa a lixeira de fora', async () => {
    const { db, chamadas } = dbCom({ count: 7, error: null })
    expect(await contarItensDoCofre(db)).toBe(7)
    expect(chamadas).toEqual(['from:cofre_itens', 'select:id:{"count":"exact","head":true}', 'is:apagado_em:null'])
  })

  it('sem contagem devolve 0', async () => {
    expect(await contarItensDoCofre(dbCom({ count: null, error: null }).db)).toBe(0)
  })

  it('tabela ausente vira null; outro erro é lançado', async () => {
    expect(await contarItensDoCofre(dbCom({ count: null, error: { code: '42P01', message: 'x' } }).db)).toBeNull()
    await expect(contarItensDoCofre(dbCom({ count: null, error: { code: '500', message: 'caiu' } }).db)).rejects.toThrow('caiu')
  })
})
