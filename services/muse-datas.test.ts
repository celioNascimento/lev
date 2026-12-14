import type { SupabaseClient } from '@supabase/supabase-js'
import { describe, expect, it } from 'vitest'
import { lerDatasDoMuse } from './muse-leitores'

type Chamada = { tabela: string; filtros: [string, unknown][] }

// Banco falso: registra tabela e filtros e devolve as linhas combinadas.
function banco(linhas: Record<string, unknown>, erros: Record<string, string> = {}) {
  const chamadas: Chamada[] = []
  const admin = {
    from(tabela: string) {
      const c: Chamada = { tabela, filtros: [] }
      chamadas.push(c)
      const resultado = () => ({ data: linhas[tabela] ?? null, error: erros[tabela] ? { message: erros[tabela] } : null })
      const q: Record<string, unknown> = {
        select: () => q,
        eq: (k: string, v: unknown) => (c.filtros.push([k, v]), q),
        in: (k: string, v: unknown) => (c.filtros.push([k, v]), Promise.resolve(resultado())),
        maybeSingle: () => Promise.resolve(resultado()),
        then: (res: (v: unknown) => unknown) => Promise.resolve(resultado()).then(res),
      }
      return q
    },
  } as unknown as SupabaseClient
  return { admin, chamadas }
}

describe('lerDatasDoMuse', () => {
  it('lê só adultos da casa da chave e monta as datas', async () => {
    const { admin, chamadas } = banco({
      casa_membros: [{ user_id: 'eu' }, { user_id: 'gih' }],
      perfis_pessoa: [{ user_id: 'gih', nome: 'Gih', nasc_dia: 20, nasc_mes: 12, nasc_ano: 1988 }],
      casa_datas: { dia: 8, mes: 1, ano: 2012 },
    })
    const r = await lerDatasDoMuse(admin, { casaId: 'c1', userId: 'eu', hoje: '2026-12-13' })
    expect(r.map((i) => i.titulo)).toEqual(['Aniversário de Gih', 'Aniversário de casamento'])
    const membros = chamadas.find((c) => c.tabela === 'casa_membros')!
    expect(membros.filtros).toEqual([['casa_id', 'c1'], ['papel', 'adulto']])
    expect(chamadas.find((c) => c.tabela === 'casa_datas')!.filtros).toContainEqual(['casa_id', 'c1'])
  })
  it('sem adultos nem casamento, devolve lista vazia sem ler perfis', async () => {
    const { admin, chamadas } = banco({ casa_membros: [], casa_datas: null })
    expect(await lerDatasDoMuse(admin, { casaId: 'c1', userId: 'eu', hoje: '2026-12-13' })).toEqual([])
    expect(chamadas.some((c) => c.tabela === 'perfis_pessoa')).toBe(false)
  })
  it('falha de leitura vira erro (a rota responde 500 sem dado)', async () => {
    const { admin } = banco({ casa_membros: [] }, { casa_membros: 'boom' })
    await expect(lerDatasDoMuse(admin, { casaId: 'c1', userId: 'eu', hoje: '2026-12-13' })).rejects.toThrow('Falha ao ler os adultos da casa')
  })
})
