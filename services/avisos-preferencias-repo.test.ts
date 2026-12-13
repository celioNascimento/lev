import type { SupabaseClient } from '@supabase/supabase-js'
import { describe, expect, it } from 'vitest'
import { criarAvisosPreferenciasRepo } from './avisos-preferencias-repo'

type Resposta = { data?: unknown; error?: { message: string; code?: string } | null }

// Cliente falso: devolve o que o teste combinar (a cadeia também pode ser "await"ada) e registra as chamadas.
function clienteFalso(resposta: Resposta = {}) {
  const chamadas: { tabela: string; metodo: string; args: unknown[] }[] = []
  const r = { data: resposta.data ?? null, error: resposta.error ?? null }
  const db = {
    from: (tabela: string) => {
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

describe('ler', () => {
  it('lê só a linha da pessoa e devolve as chaves', async () => {
    const { db, chamadas } = clienteFalso({ data: { contas: true, compromissos: false, casa: true, cartao: true, resumo: true, mostrar_valores: true } })
    const r = await criarAvisosPreferenciasRepo(db, clienteFalso().db).ler('u1')
    expect(r).toEqual({ contas: true, compromissos: false, casa: true, cartao: true, resumo: true, valores: true })
    expect(chamadas.find((c) => c.metodo === 'eq')?.args).toEqual(['user_id', 'u1'])
  })
  it('sem linha, devolve nulo (tudo ligado)', async () => {
    expect(await criarAvisosPreferenciasRepo(clienteFalso().db, clienteFalso().db).ler('u1')).toBeNull()
  })
  it('tabela ainda não criada: nulo; outro erro quebra', async () => {
    const ausente = clienteFalso({ error: { message: 'x', code: '42P01' } })
    expect(await criarAvisosPreferenciasRepo(ausente.db, clienteFalso().db).ler('u1')).toBeNull()
    const quebrado = clienteFalso({ error: { message: 'banco fora' } })
    await expect(criarAvisosPreferenciasRepo(quebrado.db, clienteFalso().db).ler('u1')).rejects.toThrow('banco fora')
  })
  it('valor estranho conta como ligado (só false desliga)', async () => {
    const { db } = clienteFalso({ data: { contas: null, compromissos: 'x', casa: true, cartao: true, resumo: false } })
    expect(await criarAvisosPreferenciasRepo(db, clienteFalso().db).ler('u1')).toEqual({ contas: true, compromissos: true, casa: true, cartao: true, resumo: false, valores: true })
  })
})

describe('gravar', () => {
  it('a chave "valores" grava na coluna mostrar_valores', async () => {
    const escrita = clienteFalso()
    await criarAvisosPreferenciasRepo(clienteFalso().db, escrita.db).gravar('u1', 'valores', false)
    const up = escrita.chamadas.find((c) => c.metodo === 'upsert')
    expect(Object.keys(up?.args[0] as object).sort()).toEqual(['atualizado_em', 'mostrar_valores', 'user_id'])
    expect(up?.args[0]).toMatchObject({ mostrar_valores: false })
  })
  it('upsert só com a chave pedida, pelo cliente de serviço (nunca pelo da pessoa)', async () => {
    const leitura = clienteFalso()
    const escrita = clienteFalso()
    await criarAvisosPreferenciasRepo(leitura.db, escrita.db).gravar('u1', 'resumo', false)
    expect(leitura.chamadas).toHaveLength(0)
    const up = escrita.chamadas.find((c) => c.metodo === 'upsert')
    expect(up?.tabela).toBe('avisos_preferencias')
    expect(up?.args[0]).toMatchObject({ user_id: 'u1', resumo: false })
    expect(Object.keys(up?.args[0] as object).sort()).toEqual(['atualizado_em', 'resumo', 'user_id'])
    expect(up?.args[1]).toEqual({ onConflict: 'user_id' })
  })
  it('erro do banco quebra (a ação transforma em mensagem amigável)', async () => {
    const escrita = clienteFalso({ error: { message: 'sem permissão' } })
    await expect(criarAvisosPreferenciasRepo(clienteFalso().db, escrita.db).gravar('u1', 'contas', true)).rejects.toThrow('sem permissão')
  })
})
