import type { SupabaseClient } from '@supabase/supabase-js'
import { describe, expect, it } from 'vitest'
import { criarAvisosCartaoRepo } from './avisos-cartao-repo'

type Resposta = { data?: unknown; error?: { message: string; code?: string } }

function clienteFalso(tabelas: Record<string, Resposta>) {
  const chamadas: { tabela: string; metodo: string; args: unknown[] }[] = []
  const db = {
    from: (tabela: string) => {
      const r = { data: tabelas[tabela]?.data ?? null, error: tabelas[tabela]?.error ?? null }
      const cadeia: object = new Proxy({}, {
        get: (_, metodo: string) => {
          if (metodo === 'then') return (res: (v: unknown) => unknown) => res(r)
          return (...args: unknown[]) => { chamadas.push({ tabela, metodo, args }); return cadeia }
        },
      })
      return cadeia
    },
  } as unknown as SupabaseClient
  return { db, chamadas }
}

const base = { preferencias: async () => new Map(), reservar: async () => [] }

describe('casas', () => {
  it('só as casas em que algum adulto tem o aviso ligado, e só com os adultos (filho e tablet ficam de fora)', async () => {
    const { db } = clienteFalso({
      casa_membros: { data: [
        { casa_id: 'familia', user_id: 'celio', papel: 'adulto' },
        { casa_id: 'familia', user_id: 'gih', papel: 'adulto' },
        { casa_id: 'familia', user_id: 'leo', papel: 'filho' },
        { casa_id: 'familia', user_id: 'tablet', papel: 'quadro' },
        { casa_id: 'pessoal-gih', user_id: 'gih', papel: 'adulto' },
        { casa_id: 'sem-aviso', user_id: 'ze', papel: 'adulto' },
      ] },
      assinaturas_push: { data: [{ user_id: 'celio' }, { user_id: 'gih' }, { user_id: 'leo' }] },
    })
    expect(await criarAvisosCartaoRepo(db, base).casas()).toEqual([
      { casaId: 'familia', adultos: ['celio', 'gih'] },
      { casaId: 'pessoal-gih', adultos: ['gih'] },
    ])
  })

  it('sem a tabela de assinaturas: vazio; outro erro quebra', async () => {
    expect(await criarAvisosCartaoRepo(clienteFalso({ casa_membros: { data: [] }, assinaturas_push: { error: { message: 'x', code: '42P01' } } }).db, base).casas()).toEqual([])
    await expect(criarAvisosCartaoRepo(clienteFalso({ casa_membros: { error: { message: 'boom', code: '500' } } }).db, base).casas()).rejects.toThrow('Falha ao ler os membros das casas')
  })
})

describe('chaves já enviadas', () => {
  it('lê só as do prefixo da pessoa e apaga só as pedidas', async () => {
    const { db, chamadas } = clienteFalso({ avisos_compromissos_enviados: { data: [{ chave: 'cartao:conf:c1:3' }] } })
    const repo = criarAvisosCartaoRepo(db, base)
    expect(await repo.chavesDoUsuario('celio', 'cartao:conf:c1:')).toEqual(['cartao:conf:c1:3'])
    expect(chamadas.find((c) => c.metodo === 'like')!.args).toEqual(['chave', 'cartao:conf:c1:%'])
    await repo.apagarChaves('celio', ['cartao:conf:c1:3'])
    expect(chamadas.find((c) => c.metodo === 'in')!.args).toEqual(['chave', ['cartao:conf:c1:3']])
    await repo.apagarChaves('celio', [])
    expect(chamadas.filter((c) => c.metodo === 'delete')).toHaveLength(1)
  })
})
