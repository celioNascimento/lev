import type { SupabaseClient } from '@supabase/supabase-js'
import { describe, expect, it } from 'vitest'
import { PRAZOS_DE_RETENCAO } from '@/lib/privacidade/retencao'
import { criarRetencaoRepo } from './retencao-repo'

describe('criarRetencaoRepo', () => {
  it('chama a função do banco e completa contagens ausentes com zero', async () => {
    const chamadas: unknown[] = []
    const db = { rpc: async (n: string, a: unknown) => { chamadas.push([n, a]); return { data: { apagou: true, contagens: { convites: 2 } }, error: null } } } as unknown as SupabaseClient
    const r = await criarRetencaoRepo(db).executar(PRAZOS_DE_RETENCAO, true)
    expect(chamadas).toEqual([['retencao_executar', { p_prazos: PRAZOS_DE_RETENCAO, p_apagar: true }]])
    expect(r.apagou).toBe(true)
    expect(r.contagens.convites).toBe(2)
    expect(r.contagens.cofreLixeira).toBe(0)
  })
  it('erro do banco vira exceção', async () => {
    const db = { rpc: async () => ({ data: null, error: { message: 'x' } }) } as unknown as SupabaseClient
    await expect(criarRetencaoRepo(db).executar(PRAZOS_DE_RETENCAO, false)).rejects.toThrow('retenção')
  })
})
