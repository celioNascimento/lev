import { describe, expect, it } from 'vitest'
import type { SupabaseClient } from '@supabase/supabase-js'
import type { NovoCompromisso } from '@/lib/quadro/agenda'
import { compromissosDoFilho, criarAgendaRepo, criarPedidosRepo, filhosDormentes, filhosDosCompromissos, listarAgenda, listarPedidos } from './quadro-repo'

type Chamada = { tabela: string; op: 'insert' | 'delete' | 'update' | 'select'; dados?: unknown; filtros: [string, unknown][] }

// Banco falso: devolve as linhas dadas por tabela (ou o erro dado) e guarda o que foi pedido, na ordem.
function bancoFalso(tabelas: Record<string, Record<string, unknown>[]>, erros: Record<string, { code?: string; message: string }> = {}) {
  const chamadas: Chamada[] = []
  const db = {
    from: (tabela: string) => {
      let atual: Chamada = { tabela, op: 'select', filtros: [] }
      const q: Record<string, unknown> = {}
      const resultado = () => {
        chamadas.push(atual)
        const erro = erros[`${tabela}:${atual.op}`] ?? null
        const linhas = tabelas[tabela] ?? []
        return { data: erro ? null : atual.op === 'select' ? linhas : linhas.length ? linhas : [{ id: 'novo' }], error: erro }
      }
      for (const f of ['eq', 'in', 'lte', 'or', 'order', 'limit', 'neq', 'gte', 'is']) q[f] = (...a: unknown[]) => { atual.filtros.push([f, a]); return q }
      q.select = () => q
      q.insert = (d: unknown) => { atual = { ...atual, op: 'insert', dados: d }; return q }
      q.delete = () => { atual = { ...atual, op: 'delete' }; return q }
      q.update = (d: unknown) => { atual = { ...atual, op: 'update', dados: d }; return q }
      q.single = () => Promise.resolve({ ...resultado(), data: { id: 'novo' } })
      q.maybeSingle = () => Promise.resolve({ ...resultado(), data: (tabelas[tabela] ?? [])[0] ?? null })
      q.then = (f: (v: unknown) => unknown) => Promise.resolve(resultado()).then(f)
      return q
    },
  } as unknown as SupabaseClient
  return { db, chamadas }
}

const linha = (id: string) => ({ id, titulo: 'Dentista', dia: '2027-01-10', hora_inicio: '09:00:00', hora_fim: null, local: null, repete: 'nao', repete_ate: null, so_adultos: true, para_todos: false, criado_por: 'ana', origem: null, para_quem: null })
const novo: NovoCompromisso = { titulo: 'Dentista', dia: '2027-01-10', horaInicio: '09:00', horaFim: null, local: null, repete: 'nao', repeteAte: null, soAdultos: true, paraTodos: false }

describe('filhosDosCompromissos', () => {
  it('agrupa os filhos por compromisso; quem não tem filhos não aparece', async () => {
    const { db } = bancoFalso({ quadro_compromisso_filhos: [{ compromisso_id: 'a', filho_id: 'f1' }, { compromisso_id: 'a', filho_id: 'f2' }, { compromisso_id: 'b', filho_id: 'f1' }] })
    const mapa = await filhosDosCompromissos(db, 'casa', ['a', 'b', 'c'])
    expect(mapa.get('a')).toEqual(['f1', 'f2'])
    expect(mapa.get('b')).toEqual(['f1'])
    expect(mapa.has('c')).toBe(false)
  })
  it('sem compromissos nem consulta o banco', async () => {
    const { db, chamadas } = bancoFalso({})
    expect((await filhosDosCompromissos(db, 'casa', [])).size).toBe(0)
    expect(chamadas).toHaveLength(0)
  })
  it('banco sem a tabela ainda (migration não aplicada): ninguém tem filhos', async () => {
    const { db } = bancoFalso({}, { 'quadro_compromisso_filhos:select': { code: '42P01', message: 'x' } })
    expect((await filhosDosCompromissos(db, 'casa', ['a'])).size).toBe(0)
  })
  it('outro erro vira falha', async () => {
    const { db } = bancoFalso({}, { 'quadro_compromisso_filhos:select': { code: 'XX', message: 'boom' } })
    await expect(filhosDosCompromissos(db, 'casa', ['a'])).rejects.toThrow(/filhos dos compromissos/)
  })
})

describe('listarAgenda com filhos', () => {
  it('só os compromissos com filhos ganham "filhos"; os outros ficam como eram', async () => {
    const { db } = bancoFalso({ quadro_compromissos: [linha('a'), linha('b')], quadro_compromisso_filhos: [{ compromisso_id: 'a', filho_id: 'f1' }], quadro_convites: [] })
    const { compromissos } = await listarAgenda(db, 'casa', '2027-01-01', '2027-01-31')
    expect(compromissos.find((c) => c.id === 'a')?.filhos).toEqual(['f1'])
    expect(compromissos.find((c) => c.id === 'b')).not.toHaveProperty('filhos')
  })
})

describe('criarAgendaRepo.criar com filhos', () => {
  it('grava o compromisso e liga os filhos (sem convites)', async () => {
    const { db, chamadas } = bancoFalso({})
    const id = await criarAgendaRepo(db, db).criar('casa', 'ana', { ...novo, filhos: ['f1', 'f2'] }, [])
    expect(id).toBe('novo')
    const ligacao = chamadas.find((c) => c.tabela === 'quadro_compromisso_filhos' && c.op === 'insert')
    expect(ligacao?.dados).toEqual([{ casa_id: 'casa', compromisso_id: 'novo', filho_id: 'f1' }, { casa_id: 'casa', compromisso_id: 'novo', filho_id: 'f2' }])
    expect(chamadas.some((c) => c.tabela === 'quadro_convites')).toBe(false)
  })
  it('se ligar os filhos falha, desfaz o compromisso e avisa', async () => {
    const { db, chamadas } = bancoFalso({}, { 'quadro_compromisso_filhos:insert': { message: 'boom' } })
    await expect(criarAgendaRepo(db, db).criar('casa', 'ana', { ...novo, filhos: ['f1'] }, [])).rejects.toThrow(/ligar os filhos/)
    expect(chamadas.some((c) => c.tabela === 'quadro_compromissos' && c.op === 'delete')).toBe(true)
  })
  it('sem filhos não toca na tabela de ligação', async () => {
    const { db, chamadas } = bancoFalso({})
    await criarAgendaRepo(db, db).criar('casa', 'ana', novo, [])
    expect(chamadas.some((c) => c.tabela === 'quadro_compromisso_filhos')).toBe(false)
  })
})

describe('criarAgendaRepo.editar com filhos', () => {
  it('acrescenta o novo e tira o que saiu (acrescenta antes de tirar)', async () => {
    const { db, chamadas } = bancoFalso({ quadro_compromisso_filhos: [{ compromisso_id: 'c1', filho_id: 'f1' }] })
    await criarAgendaRepo(db, db).editar('casa', 'c1', { ...novo, filhos: ['f2'] }, { adicionar: [], remover: [], zerar: false })
    const ops = chamadas.filter((c) => c.tabela === 'quadro_compromisso_filhos' && c.op !== 'select')
    expect(ops.map((c) => c.op)).toEqual(['insert', 'delete'])
    expect(ops[0].dados).toEqual([{ casa_id: 'casa', compromisso_id: 'c1', filho_id: 'f2' }])
    expect(ops[1].filtros).toContainEqual(['in', ['filho_id', ['f1']]])
  })
  it('sem "filhos" na edição não mexe na ligação', async () => {
    const { db, chamadas } = bancoFalso({})
    await criarAgendaRepo(db, db).editar('casa', 'c1', novo, { adicionar: [], remover: [], zerar: false })
    expect(chamadas.some((c) => c.tabela === 'quadro_compromisso_filhos')).toBe(false)
  })
})

describe('compromissosDoFilho', () => {
  it('lê as ligações do filho, depois os compromissos, e devolve cada um com todos os filhos dele', async () => {
    const { db, chamadas } = bancoFalso({
      quadro_compromisso_filhos: [{ compromisso_id: 'a', filho_id: 'f1' }, { compromisso_id: 'a', filho_id: 'f2' }],
      quadro_compromissos: [linha('a')],
    })
    const r = await compromissosDoFilho(db, 'casa', 'f1')
    expect(r).toHaveLength(1)
    expect(r[0]).toMatchObject({ id: 'a', titulo: 'Dentista', filhos: ['f1', 'f2'] })
    const ligacao = chamadas.find((c) => c.tabela === 'quadro_compromisso_filhos')
    expect(ligacao?.filtros).toContainEqual(['eq', ['filho_id', 'f1']])
    expect(ligacao?.filtros).toContainEqual(['eq', ['casa_id', 'casa']])
    const compromissos = chamadas.find((c) => c.tabela === 'quadro_compromissos')
    expect(compromissos?.filtros).toContainEqual(['eq', ['casa_id', 'casa']])
  })
  it('filho sem compromissos: lista vazia, sem nem ler a tabela de compromissos', async () => {
    const { db, chamadas } = bancoFalso({ quadro_compromisso_filhos: [] })
    expect(await compromissosDoFilho(db, 'casa', 'f1')).toEqual([])
    expect(chamadas.some((c) => c.tabela === 'quadro_compromissos')).toBe(false)
  })
  it('banco sem a tabela ainda: lista vazia; outro erro estoura', async () => {
    const sem = bancoFalso({}, { 'quadro_compromisso_filhos:select': { code: '42P01', message: 'não existe' } })
    expect(await compromissosDoFilho(sem.db, 'casa', 'f1')).toEqual([])
    const ruim = bancoFalso({}, { 'quadro_compromisso_filhos:select': { code: 'XX000', message: 'caiu' } })
    await expect(compromissosDoFilho(ruim.db, 'casa', 'f1')).rejects.toThrow('Falha ao ler os compromissos do filho')
  })
})

describe('filhosDormentes', () => {
  it('devolve os filhos da casa marcados como dormentes', async () => {
    const { db, chamadas } = bancoFalso({ casa_membros: [{ user_id: 'f1' }, { user_id: 'f2' }] })
    expect(await filhosDormentes(db, 'casa')).toEqual(['f1', 'f2'])
    expect(chamadas[0].filtros).toEqual(expect.arrayContaining([['eq', ['casa_id', 'casa']], ['eq', ['papel', 'filho']], ['eq', ['dormente', true]]]))
  })
  it('qualquer erro (inclusive coluna ausente) = ninguém dormente, sem derrubar a agenda', async () => {
    const { db } = bancoFalso({}, { 'casa_membros:select': { code: '42703', message: 'coluna não existe' } })
    expect(await filhosDormentes(db, 'casa')).toEqual([])
  })
})

describe('pedidos de alteração no repo', () => {
  const dados = { titulo: 'Dentista', dia: '2027-01-12', horaInicio: null, local: null, recado: null }
  const pedidoNovo = { id: 'p1', filho_id: 'f1', titulo: 'Festa', dia: '2027-01-10', hora_inicio: null, local: null, recado: null, situacao: 'aberto', recado_resposta: null, compromisso_id: null, criada_em: '2026-12-16T10:00:00Z' }

  it('o pedido de sempre não toca nas colunas novas ao ser criado', async () => {
    const { db, chamadas } = bancoFalso({})
    await criarPedidosRepo(db, db).criar('casa', 'f1', dados)
    const ins = chamadas.find((c) => c.op === 'insert')
    expect(ins?.dados).toEqual({ casa_id: 'casa', filho_id: 'f1', ...{ titulo: 'Dentista', dia: '2027-01-12', hora_inicio: null, local: null, recado: null } })
  })
  it('o pedido de alteração grava tipo, compromisso e título', async () => {
    const { db, chamadas } = bancoFalso({})
    await criarPedidosRepo(db, db).criar('casa', 'f1', { ...dados, alteracao: { tipo: 'mudar', alvoId: 'a', alvoTitulo: 'Dentista' } })
    expect(chamadas.find((c) => c.op === 'insert')?.dados).toMatchObject({ tipo: 'mudar', alvo_id: 'a', alvo_titulo: 'Dentista' })
  })
  it('lê o tipo e o alvo do pedido; linha sem tipo conta como "novo"', async () => {
    const { db } = bancoFalso({ quadro_pedidos: [{ ...pedidoNovo, tipo: 'cancelar', alvo_id: 'a', alvo_titulo: 'Dentista' }, { ...pedidoNovo, id: 'p2', tipo: null, alvo_id: null, alvo_titulo: null }] })
    const r = await listarPedidos(db, 'casa')
    expect(r[0]).toMatchObject({ tipo: 'cancelar', alvoId: 'a', alvoTitulo: 'Dentista' })
    expect(r[1]).toMatchObject({ tipo: 'novo', alvoId: null, alvoTitulo: null })
  })
  it('alvoDoFilho: devolve o compromisso com os filhos e a liberação da ficha', async () => {
    const { db, chamadas } = bancoFalso({ quadro_compromissos: [linha('a')], quadro_compromisso_filhos: [{ compromisso_id: 'a', filho_id: 'f1' }], filho_fichas: [{ compromissos_liberados: true }] })
    const r = await criarPedidosRepo(db, db).alvoDoFilho('casa', 'f1', 'a')
    expect(r).toEqual({ alvo: { id: 'a', titulo: 'Dentista', dia: '2027-01-10', filhos: ['f1'] }, liberado: true })
    const ficha = chamadas.find((c) => c.tabela === 'filho_fichas')
    expect(ficha?.filtros).toEqual(expect.arrayContaining([['eq', ['casa_id', 'casa']], ['eq', ['user_id', 'f1']]]))
  })
  it('alvoDoFilho: sem ficha = não liberado; compromisso inexistente = nulo', async () => {
    const sem = bancoFalso({ quadro_compromissos: [linha('a')], quadro_compromisso_filhos: [{ compromisso_id: 'a', filho_id: 'f1' }] })
    expect((await criarPedidosRepo(sem.db, sem.db).alvoDoFilho('casa', 'f1', 'a'))?.liberado).toBe(false)
    const nada = bancoFalso({})
    expect(await criarPedidosRepo(nada.db, nada.db).alvoDoFilho('casa', 'f1', 'a')).toBeNull()
  })
})
