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

describe('criarBancoRepo.salvarContas', () => {
  it('conta que já existe mantém o espaço em que está; conta nova entra no espaço da conexão', async () => {
    let gravadas: Record<string, unknown>[] = []
    const db = {
      from: () => {
        const c: Record<string, unknown> = {}
        c.select = () => c
        c.eq = () => c
        c.in = () => Promise.resolve({ data: [{ pluggy_id: 'p1', casa_id: 'casa-pessoal' }], error: null })
        c.upsert = (linhas: Record<string, unknown>[]) => {
          gravadas = linhas
          return { select: () => Promise.resolve({ data: linhas.map((l, i) => ({ id: `id-${i}`, pluggy_id: l.pluggy_id })), error: null }) }
        }
        return c
      },
    } as unknown as SupabaseClient

    const mapa = await criarBancoRepo(db).salvarContas([
      { conexao_id: 'x', pluggy_id: 'p1', casa_id: 'familia', nome: 'A' },
      { conexao_id: 'x', pluggy_id: 'p2', casa_id: 'familia', nome: 'B' },
    ])

    expect(gravadas.map((l) => l.casa_id)).toEqual(['casa-pessoal', 'familia'])
    expect(mapa.get('p2')).toBe('id-1')
  })
})

describe('criarBancoRepo.casaDasContas', () => {
  it('devolve o espaço de cada conta pelo id', async () => {
    const db = {
      from: () => ({ select: () => ({ in: () => Promise.resolve({ data: [{ id: 'c1', casa_id: 'a' }, { id: 'c2', casa_id: 'b' }], error: null }) }) }),
    } as unknown as SupabaseClient
    const mapa = await criarBancoRepo(db).casaDasContas(['c1', 'c2'])
    expect(mapa.get('c2')).toBe('b')
  })
})

describe('criarBancoRepo.salvarInvestimentos', () => {
  it('investimento que já existe mantém o espaço em que está; o novo entra no espaço da conexão', async () => {
    let gravadas: Record<string, unknown>[] = []
    const db = {
      from: () => {
        const c: Record<string, unknown> = {}
        c.select = () => c
        c.eq = () => c
        c.in = () => Promise.resolve({ data: [{ pluggy_id: 'p1', casa_id: 'casa-pessoal' }], error: null })
        c.upsert = (linhas: Record<string, unknown>[]) => {
          gravadas = linhas
          return { select: () => Promise.resolve({ data: linhas.map((l, i) => ({ id: `id-${i}`, pluggy_id: l.pluggy_id })), error: null }) }
        }
        return c
      },
    } as unknown as SupabaseClient

    const mapa = await criarBancoRepo(db).salvarInvestimentos([
      { conexao_id: 'x', pluggy_id: 'p1', casa_id: 'familia', nome: 'A' },
      { conexao_id: 'x', pluggy_id: 'p2', casa_id: 'familia', nome: 'B' },
    ])

    expect(gravadas.map((l) => l.casa_id)).toEqual(['casa-pessoal', 'familia'])
    expect(mapa.get('p2')).toBe('id-1')
  })
})

describe('criarBancoRepo.casaDosInvestimentos', () => {
  it('devolve o espaço de cada investimento pelo id', async () => {
    const db = {
      from: () => ({ select: () => ({ in: () => Promise.resolve({ data: [{ id: 'i1', casa_id: 'a' }, { id: 'i2', casa_id: 'b' }], error: null }) }) }),
    } as unknown as SupabaseClient
    const mapa = await criarBancoRepo(db).casaDosInvestimentos(['i1', 'i2'])
    expect(mapa.get('i2')).toBe('b')
  })
})
