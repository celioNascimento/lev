import type { SupabaseClient } from '@supabase/supabase-js'
import { describe, expect, it } from 'vitest'
import { criarSolicitacoesRepo } from './solicitacoes-titular-repo'

type Res = { data?: unknown; error?: { message: string } | null; count?: number }

// Banco falso: cada consulta é identificada por "tabela.primeira_operação" e responde o que o teste configurou.
function dbFalso(respostas: Record<string, Res>) {
  const log: string[] = []
  const construtor = (tabela: string) => {
    let op = ''
    const corpo: { dados?: unknown } = {}
    const filtros: string[] = []
    const b: Record<string, unknown> = {}
    const resolver = (): Res => {
      log.push(`${tabela}.${op}${corpo.dados ? ':' + JSON.stringify(corpo.dados) : ''}${filtros.length ? ' [' + filtros.join(',') + ']' : ''}`)
      return respostas[`${tabela}.${op}`] ?? { data: null, error: null }
    }
    for (const m of ['select', 'insert', 'update', 'eq', 'in', 'order', 'limit']) {
      b[m] = (...a: unknown[]) => {
        if (m === 'select' && !op) op = 'select'
        if (m === 'insert' || m === 'update') {
          op = m
          corpo.dados = a[0]
        }
        if (m === 'eq' || m === 'in') filtros.push(`${m}:${String(a[0])}=${JSON.stringify(a[1])}`)
        return b
      }
    }
    b.maybeSingle = async () => resolver()
    b.then = (ok: (v: Res) => unknown, falha?: (e: unknown) => unknown) => Promise.resolve(resolver()).then(ok, falha)
    return b
  }
  const db = {
    from: construtor,
    auth: { admin: { getUserById: async (id: string) => ({ data: { user: { email: `${id}@t.t` } } }) } },
  } as unknown as SupabaseClient
  return { db, log }
}

describe('criarSolicitacoesRepo', () => {
  it('papel: tablet vence filho, que vence adulto', async () => {
    for (const [papeis, esperado] of [[['adulto'], 'adulto'], [['adulto', 'filho'], 'filho'], [['quadro'], 'quadro'], [[], null]] as const) {
      const { db } = dbFalso({ 'casa_membros.select': { data: papeis.map((papel) => ({ papel })) } })
      expect(await criarSolicitacoesRepo(db).papel('u1'), papeis.join()).toBe(esperado)
    }
  })

  it('criar grava só os campos do pedido (o estado e a data nascem no banco)', async () => {
    const { db, log } = dbFalso({})
    await criarSolicitacoesRepo(db).criar({ userId: 'u1', titularId: null, tipo: 'acesso', descricao: 'x', prazoEm: '2026-12-20T12:00:00.000Z' })
    expect(log).toEqual(['solicitacoes_titular.insert:{"user_id":"u1","titular_id":null,"tipo":"acesso","descricao":"x","prazo_em":"2026-12-20T12:00:00.000Z"}'])
  })

  it('criar propaga a falha do banco', async () => {
    const { db } = dbFalso({ 'solicitacoes_titular.insert': { error: { message: 'boom' } } })
    await expect(criarSolicitacoesRepo(db).criar({ userId: 'u1', titularId: null, tipo: 'acesso', descricao: 'x', prazoEm: 'p' })).rejects.toThrow('Falha ao registrar o pedido: boom')
  })

  it('responder só grava em pedido ainda em aberto e diz se gravou', async () => {
    const dados = { estado: 'atendida' as const, resposta: 'ok', respondidaPor: 'celio', respondidaEm: '2026-12-05T12:00:00.000Z' }
    const { db, log } = dbFalso({ 'solicitacoes_titular.update': { data: [{ id: 'p1' }] } })
    expect(await criarSolicitacoesRepo(db).responder('p1', dados)).toBe(true)
    expect(log[0]).toContain('"respondida_por":"celio"')
    expect(log[0]).toContain('in:estado=["aberta","em_andamento"]')
    const { db: db2 } = dbFalso({ 'solicitacoes_titular.update': { data: [] } })
    expect(await criarSolicitacoesRepo(db2).responder('p1', dados)).toBe(false)
  })

  it('doSolicitante traz o nome do filho quando o pedido é em nome dele', async () => {
    const linha = { id: 'p1', user_id: 'u1', titular_id: 'f1', tipo: 'acesso', descricao: 'x', estado: 'aberta', criada_em: 'c', prazo_em: 'p', respondida_em: null, resposta: null }
    const { db } = dbFalso({ 'solicitacoes_titular.select': { data: [linha] }, 'perfis_pessoa.select': { data: [{ user_id: 'f1', nome: 'Caio' }] } })
    const [s] = await criarSolicitacoesRepo(db).doSolicitante('u1')
    expect(s).toMatchObject({ id: 'p1', emNomeDe: 'Caio', estado: 'aberta', prazoEm: 'p' })
  })

  it('todos traz nome e e-mail de quem pediu; conta já excluída vem sem os dois', async () => {
    const base = { tipo: 'acesso', descricao: 'x', estado: 'aberta', criada_em: 'c', prazo_em: 'p', respondida_em: null, resposta: null, titular_id: null }
    const { db } = dbFalso({
      'solicitacoes_titular.select': { data: [{ ...base, id: 'a', user_id: 'u1' }, { ...base, id: 'b', user_id: null }] },
      'perfis_pessoa.select': { data: [{ user_id: 'u1', nome: 'Ana' }] },
    })
    const fila = await criarSolicitacoesRepo(db).todos()
    expect(fila.find((x) => x.id === 'a')).toMatchObject({ solicitanteNome: 'Ana', solicitanteEmail: 'u1@t.t' })
    expect(fila.find((x) => x.id === 'b')).toMatchObject({ solicitanteNome: null, solicitanteEmail: null })
  })
})
