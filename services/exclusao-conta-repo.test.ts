import type { SupabaseClient } from '@supabase/supabase-js'
import { describe, expect, it } from 'vitest'
import { criarExclusaoRepo } from './exclusao-conta-repo'

type Res = { data?: unknown; error?: { message: string } | null }

// Banco falso: cada consulta é identificada por "tabela.primeira_operação" e responde o que o teste configurou.
function dbFalso(respostas: Record<string, Res>, marcaFalha = false) {
  const log: string[] = []
  const construtor = (tabela: string) => {
    let op = ''
    const corpo: { update?: unknown } = {}
    const b: Record<string, unknown> = {}
    const resolver = (): Res => {
      log.push(`${tabela}.${op}${corpo.update ? ':' + JSON.stringify(corpo.update) : ''}`)
      return respostas[`${tabela}.${op}`] ?? { data: null, error: null }
    }
    for (const m of ['select', 'insert', 'update', 'eq', 'in', 'is', 'lte', 'not', 'order', 'limit']) {
      b[m] = (...a: unknown[]) => {
        if (m === 'select' && !op) op = 'select'
        if (m === 'insert' || m === 'update') {
          op = m
          corpo.update = a[0]
        }
        return b
      }
    }
    b.maybeSingle = async () => resolver()
    b.single = async () => resolver()
    b.then = (ok: (v: Res) => unknown, falha?: (e: unknown) => unknown) => Promise.resolve(resolver()).then(ok, falha)
    return b
  }
  const db = {
    from: construtor,
    auth: {
      admin: {
        updateUserById: async (id: string, dados: { app_metadata: Record<string, unknown> }) => {
          log.push(`conta.${id}:${JSON.stringify(dados.app_metadata)}`)
          return { error: marcaFalha ? { message: 'falhou' } : null }
        },
      },
    },
  } as unknown as SupabaseClient
  return { db, log }
}

const base: Record<string, Res> = {
  'casa_membros.select': { data: [{ casa_id: 'cp' }] },
  'casas.select': { data: [{ id: 'cp' }] },
  'conexoes_bancarias.select': { data: [{ id: 'c1', leitura_pausada_em: null }, { id: 'c2', leitura_pausada_em: '2026-01-01' }] },
  'exclusoes_conta.insert': { data: { id: 'p1' } },
}

describe('criarExclusaoRepo.agendar', () => {
  it('registra o pedido, pausa só os bancos do Meu que estavam lendo e marca a conta', async () => {
    const { db, log } = dbFalso(base)
    await criarExclusaoRepo(db).agendar('u1', { executarEm: '2027-01-04T00:00:00.000Z', desconectarBancos: true })
    expect(log).toContain('exclusoes_conta.insert:{"user_id":"u1","executar_em":"2027-01-04T00:00:00.000Z","desconectar_bancos":true}')
    expect(log.some((l) => l.startsWith('conexoes_bancarias.update:{"leitura_pausada_em":"'))).toBe(true)
    expect(log).toContain('exclusoes_conta.update:{"conexoes_pausadas":["c1"]}')
    expect(log).toContain('conta.u1:{"exclusao_agendada_em":"2027-01-04T00:00:00.000Z"}')
  })
  it('se marcar a conta falha, desfaz: volta a ler os bancos, cancela o pedido e repassa o erro', async () => {
    const { db, log } = dbFalso(base, true)
    await expect(criarExclusaoRepo(db).agendar('u1', { executarEm: '2027-01-04T00:00:00.000Z', desconectarBancos: false })).rejects.toThrow('marcar a conta')
    expect(log).toContain('conexoes_bancarias.update:{"leitura_pausada_em":null}')
    expect(log.some((l) => l.startsWith('exclusoes_conta.update:{"cancelada_em":'))).toBe(true)
  })
})

describe('criarExclusaoRepo.cancelar', () => {
  it('cancela o pedido, volta a ler o que o pedido pausou e tira a marca da conta', async () => {
    const { db, log } = dbFalso({ 'exclusoes_conta.select': { data: { id: 'p1', conexoes_pausadas: ['c1'] } } })
    await criarExclusaoRepo(db).cancelar('u1')
    expect(log.some((l) => l.startsWith('exclusoes_conta.update:{"cancelada_em":'))).toBe(true)
    expect(log).toContain('conexoes_bancarias.update:{"leitura_pausada_em":null}')
    expect(log).toContain('conta.u1:{"exclusao_agendada_em":null}')
  })
  it('sem pedido ativo, só tira a marca da conta (repetir é seguro)', async () => {
    const { db, log } = dbFalso({ 'exclusoes_conta.select': { data: null } })
    await criarExclusaoRepo(db).cancelar('u1')
    expect(log.some((l) => l.startsWith('exclusoes_conta.update'))).toBe(false)
    expect(log).toContain('conta.u1:{"exclusao_agendada_em":null}')
  })
})

describe('criarExclusaoRepo.executarNoBanco / apagarConta', () => {
  it('chama a função do banco com a pessoa e a escolha, e traduz o resultado', async () => {
    const chamadas: unknown[] = []
    const db = { rpc: async (nome: string, args: unknown) => { chamadas.push([nome, args]); return { data: { familias_apagadas: 1, itens_pluggy: ['i1'] }, error: null } } } as unknown as SupabaseClient
    expect(await criarExclusaoRepo(db).executarNoBanco('u1', true)).toEqual({ familiasApagadas: 1, itensPluggy: ['i1'], dormentesApagados: [] })
    expect(chamadas).toEqual([['excluir_conta_executar', { p_user: 'u1', p_desconectar_bancos: true }]])
  })
  it('apagar uma conta que já não existe não é erro; outros erros são', async () => {
    const mk = (erro: unknown) => ({ auth: { admin: { deleteUser: async () => ({ error: erro }) } } }) as unknown as SupabaseClient
    await expect(criarExclusaoRepo(mk({ message: 'x', status: 404 })).apagarConta('u1')).resolves.toBeUndefined()
    await expect(criarExclusaoRepo(mk({ message: 'x', status: 500 })).apagarConta('u1')).rejects.toThrow('apagar a conta')
  })
})
