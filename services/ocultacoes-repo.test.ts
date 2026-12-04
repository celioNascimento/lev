import type { SupabaseClient } from '@supabase/supabase-js'
import { describe, expect, it, vi } from 'vitest'
import { criarOcultacoesRepo, listarReservadas } from './ocultacoes-repo'

const USUARIO = '11111111-1111-4111-8111-111111111111'
const TX = '3f1c2a9e-0000-4000-8000-000000000001'

// Cliente falso: `rpc` e `from` devolvem o que o teste combinar; qualquer método da cadeia devolve a própria cadeia.
function clienteFalso(opcoes: { rpc?: { data?: unknown; error?: { message: string; code?: string } | null }; tabelas?: Record<string, { data?: unknown; error?: { message: string; code?: string } | null }> }) {
  const rpc = vi.fn(async () => ({ data: opcoes.rpc?.data ?? null, error: opcoes.rpc?.error ?? null }))
  const db = {
    rpc,
    from: (tabela: string) => {
      const resultado = { data: opcoes.tabelas?.[tabela]?.data ?? null, error: opcoes.tabelas?.[tabela]?.error ?? null }
      const cadeia: object = new Proxy({}, { get: (_, p) => (p === 'then' ? undefined : p === 'maybeSingle' ? async () => resultado : () => cadeia) })
      return cadeia
    },
  } as unknown as SupabaseClient
  return { db, rpc }
}

describe('listarReservadas', () => {
  it('converte as linhas do banco (só valor, data, conta...)', async () => {
    const { db, rpc } = clienteFalso({ rpc: { data: [{ id: TX, conta_id: 'c1', valor: '-50.00', tipo: 'DEBIT', data: '2026-12-10T12:00:00Z', parcela_atual: 1, parcela_total: 3, moeda: 'BRL', fatura_mes_previsto: null, manual: false, descricao: 'NAO-DEVE-PASSAR', categoria: 'Shopping' }] } })
    const r = await listarReservadas(db, '2026-09-01T00:00:00Z')
    expect(rpc).toHaveBeenCalledWith('lancamentos_reservados', { p_desde: '2026-09-01T00:00:00Z' })
    expect(r).toEqual([{ id: TX, conta_id: 'c1', valor: '-50.00', tipo: 'DEBIT', data: '2026-12-10T12:00:00Z', parcela_atual: 1, parcela_total: 3, moeda: 'BRL', fatura_mes_previsto: null, manual: false }])
    expect(JSON.stringify(r)).not.toContain('NAO-DEVE-PASSAR')
  })

  it('função ainda não criada no banco: nada reservado, sem quebrar a tela', async () => {
    expect(await listarReservadas(clienteFalso({ rpc: { error: { message: 'x', code: '42883' } } }).db, '2026-09-01T00:00:00Z')).toEqual([])
    expect(await listarReservadas(clienteFalso({ rpc: { error: { message: 'x', code: 'PGRST202' } } }).db, '2026-09-01T00:00:00Z')).toEqual([])
  })

  it('outro erro do banco quebra (não esconde um problema real)', async () => {
    await expect(listarReservadas(clienteFalso({ rpc: { error: { message: 'boom', code: '500' } } }).db, '2026-09-01T00:00:00Z')).rejects.toThrow('Falha ao ler os lançamentos reservados')
  })
})

describe('criarOcultacoesRepo', () => {
  it('ocultar chama a função do banco com o login da pessoa (p_quem) e executa de verdade', async () => {
    const { db: servico, rpc } = clienteFalso({})
    const repo = criarOcultacoesRepo(clienteFalso({}).db, servico, USUARIO)
    const r = await repo.ocultar({ transacaoId: TX, casaToda: false, usuarios: ['22222222-2222-4222-8222-222222222222'], ate: '2026-12-25', chave: 'loja|5|c1' })
    expect(r).toEqual({ ok: true })
    expect(rpc).toHaveBeenCalledWith('ocultar_lancamento', { p_transacao: TX, p_quem: USUARIO, p_casa_toda: false, p_usuarios: ['22222222-2222-4222-8222-222222222222'], p_ate: '2026-12-25', p_chave_ts: 'loja|5|c1', p_executar: true })
  })

  it('mensagem de regra do banco ("LEV: ...") volta para a tela sem o prefixo', async () => {
    const { db: servico } = clienteFalso({ rpc: { error: { message: 'LEV: Este lançamento já foi ocultado por outra pessoa.' } } })
    const repo = criarOcultacoesRepo(clienteFalso({}).db, servico, USUARIO)
    expect(await repo.ocultar({ transacaoId: TX, casaToda: true, usuarios: [], ate: '2026-12-25', chave: null })).toEqual({ ok: false, erro: 'Este lançamento já foi ocultado por outra pessoa.' })
  })

  it('erro técnico do banco não vaza para a tela', async () => {
    const { db: servico } = clienteFalso({ rpc: { error: { message: 'permission denied for table interna' } } })
    const repo = criarOcultacoesRepo(clienteFalso({}).db, servico, USUARIO)
    await expect(repo.ocultar({ transacaoId: TX, casaToda: true, usuarios: [], ate: '2026-12-25', chave: null })).rejects.toThrow('Falha ao ocultar o lançamento')
  })

  it('mostrar chama a função do banco com quem pede', async () => {
    const { db: servico, rpc } = clienteFalso({})
    await criarOcultacoesRepo(clienteFalso({}).db, servico, USUARIO).mostrar(TX)
    expect(rpc).toHaveBeenCalledWith('mostrar_lancamento', { p_transacao: TX, p_quem: USUARIO })
  })

  it('ocultacaoDe: devolve a ocultação que ainda vale; ocultação vencida ou de outra pessoa vira null', async () => {
    const futuro = '2999-01-01'
    const usuarioDb = clienteFalso({ tabelas: { transacoes_bancarias: { data: { oculta_id: 'o1' } }, ocultacoes_transacao: { data: { casa_toda: true, usuarios: [], ate: futuro } } } }).db
    expect(await criarOcultacoesRepo(usuarioDb, clienteFalso({}).db, USUARIO).ocultacaoDe(TX)).toEqual({ ate: futuro, casaToda: true, usuarios: [] })

    const vencida = clienteFalso({ tabelas: { transacoes_bancarias: { data: { oculta_id: 'o1' } }, ocultacoes_transacao: { data: { casa_toda: true, usuarios: [], ate: '2020-01-01' } } } }).db
    expect(await criarOcultacoesRepo(vencida, clienteFalso({}).db, USUARIO).ocultacaoDe(TX)).toBeNull()

    const deOutra = clienteFalso({ tabelas: { transacoes_bancarias: { data: { oculta_id: 'o1' } }, ocultacoes_transacao: { data: null } } }).db
    expect(await criarOcultacoesRepo(deOutra, clienteFalso({}).db, USUARIO).ocultacaoDe(TX)).toBeNull()

    const semOcultacao = clienteFalso({ tabelas: { transacoes_bancarias: { data: { oculta_id: null } } } }).db
    expect(await criarOcultacoesRepo(semOcultacao, clienteFalso({}).db, USUARIO).ocultacaoDe(TX)).toBeNull()
  })

  it('lancamento: diz se a casa é da Família (casas não passa pelo filtro de espaço)', async () => {
    const dados = { casa_id: 'casa-1', descricao: 'Loja 2/5', conta_id: 'c1', parcela_atual: 2, parcela_total: 5 }
    const familia = clienteFalso({ tabelas: { transacoes_bancarias: { data: dados }, casas: { data: { tipo: 'familia' } } } }).db
    expect(await criarOcultacoesRepo(familia, clienteFalso({}).db, USUARIO).lancamento(TX)).toEqual({ casaId: 'casa-1', casaTipo: 'familia', descricao: 'Loja 2/5', contaId: 'c1', parcela: { atual: 2, total: 5 } })
    const pessoal = clienteFalso({ tabelas: { transacoes_bancarias: { data: dados }, casas: { data: { tipo: 'pessoal' } } } }).db
    expect((await criarOcultacoesRepo(pessoal, clienteFalso({}).db, USUARIO).lancamento(TX))?.casaTipo).toBe('pessoal')
    const antigo = clienteFalso({ tabelas: { transacoes_bancarias: { data: dados }, casas: { error: { message: 'x', code: '42703' } } } }).db
    expect((await criarOcultacoesRepo(antigo, clienteFalso({}).db, USUARIO).lancamento(TX))?.casaTipo).toBe('familia')
    const invisivel = clienteFalso({ tabelas: { transacoes_bancarias: { data: null } } }).db
    expect(await criarOcultacoesRepo(invisivel, clienteFalso({}).db, USUARIO).lancamento(TX)).toBeNull()
  })

  it('membros: só as outras pessoas da casa, com o nome (nulo se ainda não escolheu)', async () => {
    const { db, rpc } = clienteFalso({ rpc: { data: [{ user_id: USUARIO, nome: 'Célio' }, { user_id: 'u-gi', nome: 'Giselle' }, { user_id: 'u-novo', nome: null }] } })
    expect(await criarOcultacoesRepo(db, clienteFalso({}).db, USUARIO).membros('casa-1')).toEqual([{ id: 'u-gi', nome: 'Giselle' }, { id: 'u-novo', nome: null }])
    expect(rpc).toHaveBeenCalledWith('membros_da_casa', { p_casa: 'casa-1' })
  })

  it('membros: função ainda não criada no banco vira lista vazia; outro erro quebra', async () => {
    expect(await criarOcultacoesRepo(clienteFalso({ rpc: { error: { message: 'x', code: 'PGRST202' } } }).db, clienteFalso({}).db, USUARIO).membros('casa-1')).toEqual([])
    await expect(criarOcultacoesRepo(clienteFalso({ rpc: { error: { message: 'boom', code: '500' } } }).db, clienteFalso({}).db, USUARIO).membros('casa-1')).rejects.toThrow('Falha ao ler as pessoas da casa')
  })
})
