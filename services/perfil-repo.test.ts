import type { SupabaseClient } from '@supabase/supabase-js'
import { describe, expect, it, vi } from 'vitest'
import { criarPerfilRepo } from './perfil-repo'

const USUARIO = '11111111-1111-4111-8111-111111111111'

function leitura(resultado: { data?: unknown; error?: { message: string; code?: string } | null }) {
  const eq = vi.fn(() => ({ maybeSingle: async () => ({ data: resultado.data ?? null, error: resultado.error ?? null }) }))
  const select = vi.fn(() => ({ eq }))
  const from = vi.fn(() => ({ select }))
  return { db: { from } as unknown as SupabaseClient, from, select, eq }
}

function gravacao(error: { message: string } | null = null) {
  const upsert = vi.fn(async () => ({ error }))
  const from = vi.fn(() => ({ upsert }))
  return { db: { from } as unknown as SupabaseClient, from, upsert }
}

describe('criarPerfilRepo', () => {
  it('lê só a linha da própria pessoa', async () => {
    const l = leitura({ data: { nome: 'Célio' } })
    expect(await criarPerfilRepo(l.db, gravacao().db, USUARIO).nome()).toBe('Célio')
    expect(l.from).toHaveBeenCalledWith('perfis_pessoa')
    expect(l.select).toHaveBeenCalledWith('nome')
    expect(l.eq).toHaveBeenCalledWith('user_id', USUARIO)
  })
  it('sem linha: null (ainda não escolheu o nome)', async () => {
    expect(await criarPerfilRepo(leitura({}).db, gravacao().db, USUARIO).nome()).toBeNull()
  })
  it('tabela ausente (migration não aplicada): undefined, sem quebrar', async () => {
    expect(await criarPerfilRepo(leitura({ error: { message: 'x', code: '42P01' } }).db, gravacao().db, USUARIO).nome()).toBeUndefined()
    expect(await criarPerfilRepo(leitura({ error: { message: 'x', code: 'PGRST205' } }).db, gravacao().db, USUARIO).nome()).toBeUndefined()
  })
  it('outro erro de leitura quebra (não vira "sem nome")', async () => {
    await expect(criarPerfilRepo(leitura({ error: { message: 'boom', code: '500' } }).db, gravacao().db, USUARIO).nome()).rejects.toThrow('Falha ao ler o perfil')
  })
  it('grava só nome e data, pelo cliente de serviço, sem tocar nas preferências', async () => {
    const g = gravacao()
    await criarPerfilRepo(leitura({}).db, g.db, USUARIO).salvarNome('Giselle')
    expect(g.from).toHaveBeenCalledWith('perfis_pessoa')
    const [linha, opcoes] = g.upsert.mock.calls[0] as unknown as [Record<string, unknown>, Record<string, unknown>]
    expect(Object.keys(linha).sort()).toEqual(['atualizado_em', 'nome', 'user_id'])
    expect(linha.user_id).toBe(USUARIO)
    expect(linha.nome).toBe('Giselle')
    expect(opcoes).toEqual({ onConflict: 'user_id' })
  })
  it('erro ao gravar quebra com a mensagem técnica (a ação a esconde da tela)', async () => {
    await expect(criarPerfilRepo(leitura({}).db, gravacao({ message: 'falhou' }).db, USUARIO).salvarNome('Ana')).rejects.toThrow('Falha ao salvar o nome')
  })
})
