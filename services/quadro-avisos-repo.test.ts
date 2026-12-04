import type { SupabaseClient } from '@supabase/supabase-js'
import { describe, expect, it } from 'vitest'
import { semAviso } from './quadro-avisos'
import { criarAvisadorDoServidor } from './quadro-avisos-repo'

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
