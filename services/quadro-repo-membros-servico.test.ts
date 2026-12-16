import { describe, expect, it } from 'vitest'
import type { SupabaseClient } from '@supabase/supabase-js'
import { listarMembrosPeloServico } from './quadro-repo'

type Linhas = Record<string, Record<string, unknown>[]>

// Banco falso: cada tabela devolve as linhas dadas; o filtro .in() só confere que foi pedido.
function bancoFalso(tabelas: Linhas, erroEm?: string) {
  return {
    from: (t: string) => {
      const q: Record<string, unknown> = {}
      const r = { data: erroEm === t ? null : (tabelas[t] ?? []), error: erroEm === t ? { message: 'x' } : null }
      q.select = () => q
      q.eq = () => q
      q.in = () => q
      q.order = () => Promise.resolve(r)
      q.then = (f: (v: typeof r) => unknown) => Promise.resolve(r).then(f)
      return q
    },
  } as unknown as SupabaseClient
}

describe('listarMembrosPeloServico', () => {
  it('lê membros e nomes sem depender de quem está logado', async () => {
    const db = bancoFalso({
      casa_membros: [{ user_id: 'a', papel: 'adulto' }, { user_id: 'b', papel: 'adulto' }, { user_id: 'c', papel: 'filho' }],
      perfis_pessoa: [{ user_id: 'a', nome: 'Celio' }, { user_id: 'b', nome: 'Giselle' }],
    })
    expect(await listarMembrosPeloServico(db, 'casa')).toEqual([
      { userId: 'a', nome: 'Celio', papel: 'adulto' },
      { userId: 'b', nome: 'Giselle', papel: 'adulto' },
      { userId: 'c', nome: null, papel: 'filho' },
    ])
  })
  it('casa sem membros devolve lista vazia', async () => {
    expect(await listarMembrosPeloServico(bancoFalso({ casa_membros: [] }), 'casa')).toEqual([])
  })
  it('falha de leitura vira erro', async () => {
    await expect(listarMembrosPeloServico(bancoFalso({}, 'casa_membros'), 'casa')).rejects.toThrow(/membros/)
  })
})
