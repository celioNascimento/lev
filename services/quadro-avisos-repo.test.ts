import type { SupabaseClient } from '@supabase/supabase-js'
import { describe, expect, it } from 'vitest'
import { semAviso } from './quadro-avisos'
import { criarAvisadorDoServidor, quemDesligouACasa } from './quadro-avisos-repo'

const db = {} as SupabaseClient

describe('criarAvisadorDoServidor', () => {
  it('sem as chaves VAPID, devolve o "sem aviso" (o Quadro funciona igual)', () => {
    expect(criarAvisadorDoServidor(db, {})).toBe(semAviso)
    expect(criarAvisadorDoServidor(db, { NEXT_PUBLIC_VAPID_PUBLIC_KEY: 'a', VAPID_PRIVATE_KEY: 'b' })).toBe(semAviso)
  })
  it('com as três variáveis, devolve um avisador de verdade', () => {
    const av = criarAvisadorDoServidor(db, { NEXT_PUBLIC_VAPID_PUBLIC_KEY: 'a', VAPID_PRIVATE_KEY: 'b', VAPID_SUBJECT: 'mailto:eu@exemplo.com' })
    expect(av).not.toBe(semAviso)
    expect(typeof av).toBe('function')
  })
})

describe('quemDesligouACasa', () => {
  function cliente(resposta: { data?: { user_id: string }[]; error?: { message: string } }) {
    const q: Record<string, unknown> = {}
    const t = { select: () => q, in: () => q, eq: () => Promise.resolve(resposta) }
    Object.assign(q, t)
    return { from: () => q } as unknown as SupabaseClient
  }
  it('devolve quem guardou casa = false', async () => {
    expect(await quemDesligouACasa(cliente({ data: [{ user_id: 'beto' }] }))(['ana', 'beto'])).toEqual(new Set(['beto']))
  })
  it('se a coluna ou a tabela não existe (migration não aplicada), ninguém desligou', async () => {
    expect(await quemDesligouACasa(cliente({ error: { message: 'column "casa" does not exist' } }))(['ana'])).toEqual(new Set())
  })
  it('sem ninguém para checar, nem consulta o banco', async () => {
    const quebrado = { from: () => { throw new Error('não devia consultar') } } as unknown as SupabaseClient
    expect(await quemDesligouACasa(quebrado)([])).toEqual(new Set())
  })
})
