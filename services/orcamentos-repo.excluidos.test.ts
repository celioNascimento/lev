import type { SupabaseClient } from '@supabase/supabase-js'
import { describe, expect, it } from 'vitest'
import { criarOrcamentosRepo, listarOrcamentosExcluidos } from './orcamentos-repo'

// Cliente falso: guarda cada chamada (tabela, operação, filtros) para conferir o que foi gravado e apagado.
function cliente(leitura: { data: unknown[] | null; error: { code?: string; message: string } | null } = { data: [], error: null }) {
  const chamadas: { tabela: string; op: string; arg?: unknown; filtros: [string, unknown][] }[] = []
  const db = {
    from: (tabela: string) => {
      const reg: { tabela: string; op: string; arg?: unknown; filtros: [string, unknown][] } = { tabela, op: 'select', filtros: [] }
      const cadeia: Record<string, unknown> = {
        select: () => cadeia,
        upsert: (arg: unknown) => { reg.op = 'upsert'; reg.arg = arg; chamadas.push(reg); return Promise.resolve({ error: null }) },
        delete: () => { reg.op = 'delete'; chamadas.push(reg); return cadeia },
        eq: (c: string, v: unknown) => { reg.filtros.push([c, v]); return cadeia },
        limit: () => cadeia,
        then: (ok: (v: unknown) => unknown) => Promise.resolve(reg.op === 'select' ? leitura : { error: null }).then(ok),
      }
      return cadeia
    },
  } as unknown as SupabaseClient
  return { db, chamadas }
}

describe('listarOrcamentosExcluidos', () => {
  it('separa categorias (sub vazio) e subcategorias', async () => {
    const { db } = cliente({ data: [{ grupo: 'Pet', sub: '' }, { grupo: 'Mercado', sub: 'Feira' }, { grupo: 'Mercado', sub: 'Padaria' }], error: null })
    expect(await listarOrcamentosExcluidos(db)).toEqual({ grupos: ['Pet'], subs: { Mercado: ['Feira', 'Padaria'] } })
  })
  it('tabela ausente (migration não aplicada): nada excluído', async () => {
    const { db } = cliente({ data: null, error: { code: '42P01', message: 'x' } })
    expect(await listarOrcamentosExcluidos(db)).toEqual({ grupos: [], subs: {} })
  })
  it('outro erro é repassado', async () => {
    const { db } = cliente({ data: null, error: { code: '500', message: 'x' } })
    await expect(listarOrcamentosExcluidos(db)).rejects.toThrow()
  })
})

describe('excluirLinha', () => {
  const repo = (c: SupabaseClient) => criarOrcamentosRepo(c, c)
  it('categoria: guarda a exclusão e apaga o teto dela e os das subcategorias', async () => {
    const { db, chamadas } = cliente()
    await repo(db).excluirLinha('casa-1', 'Mercado', null)
    expect(chamadas[0]).toMatchObject({ tabela: 'orcamentos_excluidos', op: 'upsert', arg: expect.objectContaining({ casa_id: 'casa-1', grupo: 'Mercado', sub: '' }) })
    expect(chamadas.slice(1).map((c) => [c.tabela, c.op, c.filtros])).toEqual([
      ['orcamentos_categoria', 'delete', [['casa_id', 'casa-1'], ['grupo', 'Mercado']]],
      ['orcamentos_subcategoria', 'delete', [['casa_id', 'casa-1'], ['grupo', 'Mercado']]],
    ])
  })
  it('subcategoria: guarda a exclusão e apaga só o teto dela', async () => {
    const { db, chamadas } = cliente()
    await repo(db).excluirLinha('casa-1', 'Mercado', 'Feira')
    expect(chamadas[0]).toMatchObject({ tabela: 'orcamentos_excluidos', op: 'upsert', arg: expect.objectContaining({ grupo: 'Mercado', sub: 'Feira' }) })
    expect(chamadas).toHaveLength(2)
    expect(chamadas[1]).toMatchObject({ tabela: 'orcamentos_subcategoria', op: 'delete', filtros: [['casa_id', 'casa-1'], ['grupo', 'Mercado'], ['sub', 'Feira']] })
  })
  it('se não conseguir guardar a exclusão, não apaga teto nenhum', async () => {
    const chamadas: string[] = []
    const db = { from: (t: string) => ({ upsert: () => Promise.resolve({ error: { message: 'x' } }), delete: () => { chamadas.push(t); return {} } }) } as unknown as SupabaseClient
    await expect(repo(db).excluirLinha('casa-1', 'Mercado', null)).rejects.toThrow()
    expect(chamadas).toEqual([])
  })
})

describe('incluir linha (repo)', () => {
  const repo = (c: SupabaseClient) => criarOrcamentosRepo(c, c)
  it('desfazerExclusao apaga só a linha pedida (categoria = sub vazio)', async () => {
    const { db, chamadas } = cliente()
    await repo(db).desfazerExclusao('casa-1', 'Pets', null)
    await repo(db).desfazerExclusao('casa-1', 'Mercado', 'Feira')
    expect(chamadas.map((c) => [c.tabela, c.op, c.filtros])).toEqual([
      ['orcamentos_excluidos', 'delete', [['casa_id', 'casa-1'], ['grupo', 'Pets'], ['sub', '']]],
      ['orcamentos_excluidos', 'delete', [['casa_id', 'casa-1'], ['grupo', 'Mercado'], ['sub', 'Feira']]],
    ])
  })
  it('categoriaExcluida: verdadeiro quando há linha de categoria; tabela ausente = falso', async () => {
    expect(await repo(cliente({ data: [{ grupo: 'Pets' }], error: null }).db).categoriaExcluida('casa-1', 'Pets')).toBe(true)
    expect(await repo(cliente({ data: [], error: null }).db).categoriaExcluida('casa-1', 'Pets')).toBe(false)
    expect(await repo(cliente({ data: null, error: { code: '42P01', message: 'x' } }).db).categoriaExcluida('casa-1', 'Pets')).toBe(false)
  })
})
