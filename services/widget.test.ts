import type { SupabaseClient, User } from '@supabase/supabase-js'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { ItemAtencao } from '@/lib/home/atencao'
import { VERSAO_DOCUMENTOS } from '@/lib/legal/versoes'

const lerItens = vi.fn()
const listarCasas = vi.fn()
vi.mock('@/services/home-itens', () => ({ lerItensDaHome: (...a: unknown[]) => lerItens(...a) }))
vi.mock('@/services/casas-repo', () => ({ listarCasas: (...a: unknown[]) => listarCasas(...a) }))

import { lerPayloadDoWidget, type DependenciasDoWidget } from './widget'

const jwt = (aal: string) => `h.${Buffer.from(JSON.stringify({ aal })).toString('base64url')}.s`
const TOTP = { factor_type: 'totp', status: 'verified' }
const usuario = (extra: Partial<User> = {}): User => ({ id: 'u1', app_metadata: { aceite_versao: VERSAO_DOCUMENTOS }, factors: [TOTP], ...extra }) as unknown as User

const item: ItemAtencao = { id: 'conta:1', fonte: 'conta', titulo: 'Luz', detalhe: 'Vence hoje · R$ 120,00', dia: '2026-12-06', hora: null, dependeDela: true, agora: false, href: '/contas/pagar', icone: 'contas' }

function dependencias(retorno: { user: User | null; error?: unknown }): { dep: DependenciasDoWidget; getUser: ReturnType<typeof vi.fn> } {
  const getUser = vi.fn().mockResolvedValue({ data: { user: retorno.user }, error: retorno.error ?? null })
  const cliente = { auth: { getUser } } as unknown as SupabaseClient
  return { getUser, dep: { criarClienteDoToken: () => cliente, criarAdmin: () => ({}) as SupabaseClient, agora: () => new Date('2026-12-06T18:00:00.000Z') } }
}
const opcoes = { espaco: 'familia' as const, esconderValores: false }

beforeEach(() => {
  lerItens.mockReset().mockResolvedValue({ itens: [item], hoje: '2026-12-06', fora: [], papel: 'adulto' })
  listarCasas.mockReset().mockResolvedValue([{ id: 'c1', tipo: 'familia' }])
})

describe('lerPayloadDoWidget', () => {
  it('token que o Supabase não reconhece: sem-login, e nada é lido', async () => {
    const { dep, getUser } = dependencias({ user: null, error: new Error('jwt expired') })
    expect(await lerPayloadDoWidget(jwt('aal2'), opcoes, dep)).toEqual({ ok: false, erro: 'sem-login' })
    expect(getUser).toHaveBeenCalledWith(jwt('aal2'))
    expect(lerItens).not.toHaveBeenCalled()
  })

  it('só senha (aal1): acesso-bloqueado, sem ler dados', async () => {
    const { dep } = dependencias({ user: usuario() })
    expect(await lerPayloadDoWidget(jwt('aal1'), opcoes, dep)).toEqual({ ok: false, erro: 'acesso-bloqueado' })
    expect(lerItens).not.toHaveBeenCalled()
  })

  it.each([
    ['conta de tablet', { app_metadata: { tablet: true } }],
    ['exclusão agendada', { app_metadata: { aceite_versao: VERSAO_DOCUMENTOS, exclusao_agendada_em: '2026-12-01T00:00:00Z' } }],
    ['termos sem aceitar', { app_metadata: {} }],
    ['senha provisória', { app_metadata: { aceite_versao: VERSAO_DOCUMENTOS, trocar_senha: true } }],
  ])('%s: acesso-bloqueado, como no app', async (_nome, extra) => {
    const { dep } = dependencias({ user: usuario(extra as Partial<User>) })
    expect(await lerPayloadDoWidget(jwt('aal2'), opcoes, dep)).toEqual({ ok: false, erro: 'acesso-bloqueado' })
    expect(lerItens).not.toHaveBeenCalled()
  })

  it('conta em dia com senha e código: monta o payload com a hora do servidor', async () => {
    const { dep } = dependencias({ user: usuario() })
    const r = await lerPayloadDoWidget(jwt('aal2'), opcoes, dep)
    expect(r.ok).toBe(true)
    if (!r.ok) return
    expect(r.payload).toMatchObject({ versao: 1, geradoEm: '2026-12-06T18:00:00.000Z', hoje: '2026-12-06', espaco: 'familia', valoresEscondidos: false })
    expect(r.payload.urgentes.map((i) => i.id)).toEqual(['conta:1'])
    expect(lerItens).toHaveBeenCalledWith(expect.objectContaining({ usuarioId: 'u1', espaco: 'familia' }))
  })

  it('esconde os valores quando pedido', async () => {
    const { dep } = dependencias({ user: usuario() })
    const r = await lerPayloadDoWidget(jwt('aal2'), { espaco: 'meu', esconderValores: true }, dep)
    expect(r.ok && r.payload.urgentes[0].detalhe).toBe('Vence hoje · R$ ••••')
    expect(r.ok && r.payload.espaco).toBe('meu')
  })
})
