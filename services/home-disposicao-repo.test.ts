import type { SupabaseClient } from '@supabase/supabase-js'
import { describe, expect, it, vi } from 'vitest'
import { criarDisposicaoRepo } from './home-disposicao-repo'

const USUARIO = '11111111-1111-4111-8111-111111111111'

function leitura(r: { data?: unknown; error?: { message: string; code?: string } | null }) {
  const eq = vi.fn(() => ({ maybeSingle: async () => ({ data: r.data ?? null, error: r.error ?? null }) }))
  const select = vi.fn(() => ({ eq }))
  return { db: { from: vi.fn(() => ({ select })) } as unknown as SupabaseClient, select, eq }
}

// Serviço: lê a linha (select ... eq ... maybeSingle) e grava (update ... eq).
function servico(linha: unknown, erroUpdate: { message: string } | null = null) {
  const eqUpdate = vi.fn(async () => ({ error: erroUpdate }))
  const update = vi.fn(() => ({ eq: eqUpdate }))
  const eqSelect = vi.fn(() => ({ maybeSingle: async () => ({ data: linha, error: null }) }))
  const select = vi.fn(() => ({ eq: eqSelect }))
  return { db: { from: vi.fn(() => ({ select, update })) } as unknown as SupabaseClient, update, eqUpdate }
}

describe('criarDisposicaoRepo', () => {
  it('lê só a linha da própria pessoa e devolve a lista salva', async () => {
    const l = leitura({ data: { preferencias: { homeBlocos: [{ id: 'saldo', ligado: false }], outra: 1 } } })
    expect(await criarDisposicaoRepo(l.db, servico(null).db, USUARIO).ler()).toEqual([{ id: 'saldo', ligado: false }])
    expect(l.select).toHaveBeenCalledWith('preferencias')
    expect(l.eq).toHaveBeenCalledWith('user_id', USUARIO)
  })

  it('sem linha ou sem a chave: null', async () => {
    expect(await criarDisposicaoRepo(leitura({}).db, servico(null).db, USUARIO).ler()).toBeNull()
    expect(await criarDisposicaoRepo(leitura({ data: { preferencias: {} } }).db, servico(null).db, USUARIO).ler()).toBeNull()
  })

  it('tabela ausente: undefined; outro erro: quebra', async () => {
    expect(await criarDisposicaoRepo(leitura({ error: { message: 'x', code: '42P01' } }).db, servico(null).db, USUARIO).ler()).toBeUndefined()
    await expect(criarDisposicaoRepo(leitura({ error: { message: 'boom', code: '500' } }).db, servico(null).db, USUARIO).ler()).rejects.toThrow('Falha ao ler')
  })

  it('grava trocando só a nossa chave e mantendo o resto das preferências', async () => {
    const s = servico({ preferencias: { horario: '08:00', homeBlocos: [] } })
    expect(await criarDisposicaoRepo(leitura({}).db, s.db, USUARIO).gravar([{ id: 'proximos-dias', ligado: true }])).toBe(true)
    const gravado = (s.update.mock.calls[0] as unknown[])[0] as { preferencias: Record<string, unknown> }
    expect(gravado.preferencias).toEqual({ horario: '08:00', homeBlocos: [{ id: 'proximos-dias', ligado: true }] })
    expect(s.eqUpdate).toHaveBeenCalledWith('user_id', USUARIO)
  })

  it('restaurar apaga só a nossa chave', async () => {
    const s = servico({ preferencias: { horario: '08:00', homeBlocos: [{ id: 'saldo', ligado: false }] } })
    await criarDisposicaoRepo(leitura({}).db, s.db, USUARIO).gravar(null)
    expect(((s.update.mock.calls[0] as unknown[])[0] as { preferencias: unknown }).preferencias).toEqual({ horario: '08:00' })
  })

  it('sem perfil (sem linha): não grava e devolve false', async () => {
    const s = servico(null)
    expect(await criarDisposicaoRepo(leitura({}).db, s.db, USUARIO).gravar([{ id: 'proximos-dias', ligado: true }])).toBe(false)
    expect(s.update).not.toHaveBeenCalled()
  })

  it('erro ao gravar quebra', async () => {
    const s = servico({ preferencias: {} }, { message: 'boom' })
    await expect(criarDisposicaoRepo(leitura({}).db, s.db, USUARIO).gravar([{ id: 'proximos-dias', ligado: true }])).rejects.toThrow('Falha ao salvar')
  })
})
