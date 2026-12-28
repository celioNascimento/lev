import type { SupabaseClient } from '@supabase/supabase-js'
import { describe, expect, it } from 'vitest'
import { criarContasAPagarRepo, listarContasAPagar, listarPagamentosConta, listarSugestoesRecusadas } from './contas-a-pagar-repo'

type Resp = { data: unknown; error: { code?: string; message: string } | null }

// Cliente falso: responde por tabela e guarda o que foi inserido.
function cliente(respostas: Record<string, Resp>) {
  const inseridos: { tabela: string; linha: unknown }[] = []
  const db = {
    from: (tabela: string) => {
      const resp = respostas[tabela] ?? { data: [], error: null }
      const cadeia: Record<string, unknown> = {
        select: () => cadeia,
        eq: () => cadeia,
        order: () => cadeia,
        limit: () => cadeia,
        insert: (linha: unknown) => { inseridos.push({ tabela, linha }); return cadeia },
        maybeSingle: () => Promise.resolve(resp),
        single: () => Promise.resolve({ data: { id: 'nova-conta' }, error: null }),
        then: (ok: (v: unknown) => unknown) => Promise.resolve(resp).then(ok),
      }
      return cadeia
    },
  } as unknown as SupabaseClient
  return { db, inseridos }
}

describe('leituras tolerantes à migration ainda não aplicada', () => {
  const ausente: Resp = { data: null, error: { code: '42P01', message: 'x' } }
  it('sem as tabelas, a tela abre vazia', async () => {
    const { db } = cliente({ contas_a_pagar: ausente, pagamentos_conta: ausente, sugestoes_recusadas: ausente, contas_a_pagar_valores: ausente })
    expect(await listarSugestoesRecusadas(db)).toEqual([])
    expect(await listarContasAPagar(db)).toEqual([])
    expect(await listarPagamentosConta(db)).toEqual([])
  })
  it('outro erro é repassado', async () => {
    const { db } = cliente({ contas_a_pagar: { data: null, error: { code: '500', message: 'x' } } })
    await expect(listarContasAPagar(db)).rejects.toThrow()
  })
  it('converte as colunas do banco', async () => {
    const { db } = cliente({
      contas_a_pagar: { data: [{ id: 'a', casa_id: 'c', nome: 'Luz', grupo: 'Moradia', sub: null, recorrencia: 'anual', dia: 10, mes: 3, data_avulsa: null, valor_estimado: '120.50', inicio: '2026-12', fim: null, no_cartao: false, transacao_origem_id: null }], error: null },
      pagamentos_conta: { data: [{ conta_id: 'a', competencia: '2026-12', valor_real: '118.4', pago_em: '2026-12-09', forma: 'dinheiro', transacao_id: 't' }], error: null },
    })
    expect(await listarContasAPagar(db)).toEqual([{ id: 'a', nome: 'Luz', grupo: 'Moradia', sub: null, recorrencia: 'anual', dia: 10, mes: 3, dataAvulsa: null, valorEstimado: 120.5, inicio: '2026-12', fim: null, noCartao: false, transacaoOrigemId: null }])
    expect(await listarPagamentosConta(db)).toEqual([{ contaId: 'a', competencia: '2026-12', valorReal: 118.4, pagoEm: '2026-12-09', forma: 'dinheiro', transacaoId: 't' }])
  })
})

describe('valores do mês', () => {
  const contaLuz = { id: 'a', casa_id: 'c', nome: 'Luz', grupo: 'Moradia', sub: null, recorrencia: 'mensal', dia: 7, mes: null, data_avulsa: null, valor_estimado: '280', inicio: '2026-12', fim: null, no_cartao: false, transacao_origem_id: null }
  it('as contas já vêm com o valor ajustado de cada mês', async () => {
    const { db } = cliente({ contas_a_pagar: { data: [contaLuz], error: null }, contas_a_pagar_valores: { data: [{ conta_id: 'a', competencia: '2027-01', valor: '236.55' }], error: null } })
    const [luz] = await listarContasAPagar(db)
    expect(luz.valoresDoMes).toEqual({ '2027-01': 236.55 })
  })
  it('sem a tabela nova (migration não aplicada), as contas abrem com o estimado', async () => {
    const { db } = cliente({ contas_a_pagar: { data: [contaLuz], error: null }, contas_a_pagar_valores: { data: null, error: { code: 'PGRST205', message: 'x' } } })
    const [luz] = await listarContasAPagar(db)
    expect(luz.valoresDoMes).toBeUndefined()
    expect(await criarContasAPagarRepo(db, db).valorDoMes('a', '2027-01')).toBeNull()
  })
})

describe('contaDinheiro', () => {
  it('usa a conta preferida se for da casa, senão a primeira', async () => {
    const { db } = cliente({ contas_bancarias: { data: [{ id: 'm1' }, { id: 'm2' }], error: null } })
    const repo = criarContasAPagarRepo(db, db)
    expect(await repo.contaDinheiro('casa', 'm2')).toBe('m2')
    expect(await repo.contaDinheiro('casa', 'de-outra-casa')).toBe('m1')
    expect(await repo.contaDinheiro('casa', null)).toBe('m1')
  })
  it('sem conta manual, cria a "Dinheiro"', async () => {
    const { db, inseridos } = cliente({ contas_bancarias: { data: [], error: null } })
    expect(await criarContasAPagarRepo(db, db).contaDinheiro('casa', null)).toBe('nova-conta')
    expect(inseridos[0]).toMatchObject({ tabela: 'contas_bancarias', linha: expect.objectContaining({ casa_id: 'casa', tipo: 'BANK', nome: 'Dinheiro', manual: true }) })
  })
})

describe('saidaDoExtrato', () => {
  const repoCom = (linha: unknown) => {
    const { db } = cliente({ transacoes_bancarias: { data: linha, error: null } })
    return criarContasAPagarRepo(db, db)
  }
  it('aceita débito de conta corrente que veio do banco, em valor positivo e no dia local', async () => {
    const repo = repoCom({ valor: '-118.40', tipo: 'DEBIT', data: '2026-12-10T01:30:00Z', manual: false, contas_bancarias: { tipo: 'BANK' } })
    expect(await repo.saidaDoExtrato('t')).toEqual({ valor: 118.4, dia: '2026-12-09' })
  })
  it('recusa manual, crédito, cartão e inexistente', async () => {
    expect(await repoCom({ valor: -1, tipo: 'DEBIT', data: '2026-12-10T12:00:00Z', manual: true, contas_bancarias: { tipo: 'BANK' } }).saidaDoExtrato('t')).toBeNull()
    expect(await repoCom({ valor: 1, tipo: 'CREDIT', data: '2026-12-10T12:00:00Z', manual: false, contas_bancarias: { tipo: 'BANK' } }).saidaDoExtrato('t')).toBeNull()
    expect(await repoCom({ valor: -1, tipo: 'DEBIT', data: '2026-12-10T12:00:00Z', manual: false, contas_bancarias: { tipo: 'CREDIT' } }).saidaDoExtrato('t')).toBeNull()
    expect(await repoCom(null).saidaDoExtrato('t')).toBeNull()
  })
})
