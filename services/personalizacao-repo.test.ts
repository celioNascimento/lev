import type { SupabaseClient } from '@supabase/supabase-js'
import { describe, expect, it, vi } from 'vitest'
import { criarPersonalizacaoRepo, gravarRegra } from './personalizacao-repo'

// Cliente falso: guarda as chamadas e devolve o que o teste mandar em cada passo.
function clienteFalso(linhasAtualizadas: { id: string }[], erroUpdate: string | null = null, erroInsert: string | null = null) {
  const chamadas: unknown[][] = []
  const cadeia = (resultado: () => unknown) => {
    const c: Record<string, unknown> = {}
    for (const m of ['eq', 'select']) c[m] = (...a: unknown[]) => { chamadas.push([m, ...a]); return c }
    c.then = (ok: (v: unknown) => unknown) => Promise.resolve(resultado()).then(ok)
    return c
  }
  const db = {
    from: () => ({
      update: (v: unknown) => { chamadas.push(['update', v]); return cadeia(() => ({ data: linhasAtualizadas, error: erroUpdate ? { message: erroUpdate } : null })) },
      insert: (v: unknown) => { chamadas.push(['insert', v]); return cadeia(() => ({ error: erroInsert ? { message: erroInsert } : null })) },
      upsert: vi.fn(() => { throw new Error('upsert não funciona com índice parcial') }),
    }),
  } as unknown as SupabaseClient
  return { db, chamadas }
}

describe('gravarRegra', () => {
  it('atualiza a regra que já existe, sem criar outra', async () => {
    const { db, chamadas } = clienteFalso([{ id: 'r1' }])
    await gravarRegra(db, 'casa-1', { transacao_id: 't1' }, 'Padaria', 'gravar a correção')
    expect(chamadas.some((c) => c[0] === 'update')).toBe(true)
    expect(chamadas.some((c) => c[0] === 'insert')).toBe(false)
    expect(chamadas).toContainEqual(['eq', 'transacao_id', 't1'])
  })
  it('cria a regra quando ainda não existe (por compra e por nome)', async () => {
    const a = clienteFalso([])
    await gravarRegra(a.db, 'casa-1', { transacao_id: 't1' }, 'Padaria', 'gravar a correção')
    expect(a.chamadas).toContainEqual(['insert', { casa_id: 'casa-1', grupo: 'Padaria', sub: null, transacao_id: 't1' }])
    const b = clienteFalso([])
    await gravarRegra(b.db, 'casa-1', { trecho: 'padaria' }, 'Padaria', 'gravar a regra')
    expect(b.chamadas).toContainEqual(['insert', { casa_id: 'casa-1', grupo: 'Padaria', sub: null, trecho: 'padaria' }])
  })
  it('grava a subcategoria junto, e sem a coluna (migration pendente) grava como antes', async () => {
    const a = clienteFalso([])
    await gravarRegra(a.db, 'casa-1', { trecho: 'condominio' }, 'Casa e contas', 'gravar a regra', 'Condomínio')
    expect(a.chamadas).toContainEqual(['insert', { casa_id: 'casa-1', grupo: 'Casa e contas', sub: 'Condomínio', trecho: 'condominio' }])
  })
  it('regra de renda: grava a natureza junto, e por nome só atualiza a regra de renda (a de gasto é outra linha)', async () => {
    const a = clienteFalso([])
    await gravarRegra(a.db, 'casa-1', { trecho: 'empresa x' }, 'Salário', 'gravar a regra', null, 'renda')
    expect(a.chamadas).toContainEqual(['eq', 'natureza', 'renda'])
    expect(a.chamadas).toContainEqual(['insert', { casa_id: 'casa-1', grupo: 'Salário', sub: null, natureza: 'renda', trecho: 'empresa x' }])
    const b = clienteFalso([{ id: 'r1' }])
    await gravarRegra(b.db, 'casa-1', { transacao_id: 't1' }, '13º salário', 'gravar a correção', null, 'renda')
    expect(b.chamadas).toContainEqual(['update', { grupo: '13º salário', sub: null, natureza: 'renda' }])
    expect(b.chamadas.some((c) => c[0] === 'insert')).toBe(false)
  })
  it('regra de gasto por nome só mexe na regra de gasto, e não grava natureza (é o padrão da coluna)', async () => {
    const a = clienteFalso([])
    await gravarRegra(a.db, 'casa-1', { trecho: 'padaria' }, 'Padaria', 'gravar a regra')
    expect(a.chamadas).toContainEqual(['eq', 'natureza', 'gasto'])
    expect(a.chamadas).toContainEqual(['insert', { casa_id: 'casa-1', grupo: 'Padaria', sub: null, trecho: 'padaria' }])
  })
  it('devolve erro claro quando o banco recusa', async () => {
    await expect(gravarRegra(clienteFalso([], 'falhou').db, 'c', { trecho: 'x' }, 'G', 'gravar a regra')).rejects.toThrow(/gravar a regra: falhou/)
    await expect(gravarRegra(clienteFalso([], null, 'recusou').db, 'c', { trecho: 'x' }, 'G', 'gravar a regra')).rejects.toThrow(/recusou/)
  })
})

// Cliente falso só para a consulta das casas: devolve as linhas (ou o erro) que o teste mandar.
function clienteDeCasas(linhas: { id: string; tipo?: string }[], erroTipo = false) {
  const consultas: string[] = []
  const db = {
    from: () => ({
      select: (colunas: string) => {
        consultas.push(colunas)
        if (erroTipo && colunas.includes('tipo')) return Promise.resolve({ data: null, error: { code: '42703', message: 'column casas.tipo does not exist' } })
        return Promise.resolve({ data: linhas.map(({ id, tipo }) => (colunas.includes('tipo') ? { id, tipo } : { id })), error: null })
      },
    }),
  } as unknown as SupabaseClient
  return { db, consultas }
}

describe('criarPersonalizacaoRepo.obterCasaId', () => {
  const duas = [
    { id: 'casa-familia', tipo: 'familia' },
    { id: 'casa-pessoal', tipo: 'pessoal' },
  ]
  it('com família e pessoal, devolve a do espaço escolhido (padrão: família)', async () => {
    const { db } = clienteDeCasas(duas)
    expect(await criarPersonalizacaoRepo(db, db).obterCasaId()).toBe('casa-familia')
    expect(await criarPersonalizacaoRepo(db, db, 'familia').obterCasaId()).toBe('casa-familia')
    expect(await criarPersonalizacaoRepo(db, db, 'meu').obterCasaId()).toBe('casa-pessoal')
  })
  it('em "Tudo" não escolhe casa (null), para nada ser gravado no lugar errado', async () => {
    const { db } = clienteDeCasas(duas)
    expect(await criarPersonalizacaoRepo(db, db, 'tudo').obterCasaId()).toBeNull()
  })
  it('com uma casa só continua achando ela, como antes', async () => {
    const { db } = clienteDeCasas([{ id: 'unica', tipo: 'familia' }])
    expect(await criarPersonalizacaoRepo(db, db, 'meu').obterCasaId()).toBe('unica')
  })
  it('sem a coluna tipo (migration pendente), trata a casa única como família', async () => {
    const { db, consultas } = clienteDeCasas([{ id: 'unica' }], true)
    expect(await criarPersonalizacaoRepo(db, db).obterCasaId()).toBe('unica')
    expect(consultas).toEqual(['id, tipo', 'id'])
  })
})
