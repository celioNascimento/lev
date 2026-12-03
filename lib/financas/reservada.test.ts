import { describe, expect, it } from 'vitest'
import { GRUPO_EM_PROCESSAMENTO } from './categorias'
import { classificar } from './classificar'
import { textoNeutro, transacaoReservada, type LinhaReservada } from './reservada'

const linha = (o: Partial<LinhaReservada> = {}): LinhaReservada => ({
  id: '3f1c2a9e-0000-4000-8000-000000000001',
  conta_id: 'conta-1',
  valor: -120.5,
  tipo: 'DEBIT',
  data: '2026-12-10T15:00:00-03:00',
  parcela_atual: null,
  parcela_total: null,
  moeda: null,
  fatura_mes_previsto: null,
  manual: false,
  ...o,
})

describe('textoNeutro', () => {
  it('é sempre o mesmo para o mesmo lançamento', () => {
    expect(textoNeutro('abc')).toBe(textoNeutro('abc'))
  })

  it('varia entre lançamentos (não é um texto só) e nunca é vazio', () => {
    const ids = Array.from({ length: 60 }, (_, i) => `id-${i}`)
    const textos = new Set(ids.map(textoNeutro))
    expect(textos.size).toBeGreaterThan(3)
    for (const t of textos) expect(t.length).toBeGreaterThan(3)
  })
})

describe('transacaoReservada', () => {
  it('traz só o que o banco entrega: valor, data, conta; descrição neutra e sem categoria', () => {
    const t = transacaoReservada(linha(), 'BANK')
    expect(t).toMatchObject({ id: '3f1c2a9e-0000-4000-8000-000000000001', valor: -120.5, tipo: 'DEBIT', contaId: 'conta-1', categoria: null, reservada: true, contaTipo: 'BANK' })
    expect(t.descricao).toBe(textoNeutro(t.id))
    expect(t.nota).toBeUndefined()
    expect(t.tags).toBeUndefined()
    expect(t.projeto).toBeUndefined()
  })

  it('mantém parcela, mês de fatura, manual e moeda estrangeira', () => {
    const t = transacaoReservada(linha({ parcela_atual: 2, parcela_total: 5, fatura_mes_previsto: '2026-12', manual: true, moeda: 'USD', valor: '30.00' }), 'CREDIT')
    expect(t.parcela).toEqual({ atual: 2, total: 5 })
    expect(t.faturaMes).toBe('2026-12')
    expect(t.manual).toBe(true)
    expect(t.moeda).toBe('USD')
    expect(t.valor).toBe(30)
  })

  it('moeda em reais não aparece como estrangeira', () => {
    expect(transacaoReservada(linha({ moeda: 'BRL' }), 'BANK').moeda).toBeUndefined()
  })
})

describe('classificar: lançamento reservado', () => {
  it('saída vira gasto em "Em processamento", sem regra nem categoria do banco', () => {
    const c = classificar({ ...transacaoReservada(linha(), 'BANK'), categoria: 'Groceries' }, [{ grupo: 'Mercado', contem: 'sincronizando' }])
    expect(c).toMatchObject({ grupo: GRUPO_EM_PROCESSAMENTO, sub: null, natureza: 'gasto', fluxo: -120.5, porRegra: false, mes: '2026-12' })
  })

  it('compra no cartão (valor positivo) também é gasto; o valor conta igual', () => {
    const c = classificar(transacaoReservada(linha({ valor: 300, tipo: 'CREDIT' }), 'CREDIT'), [])
    expect(c).toMatchObject({ grupo: GRUPO_EM_PROCESSAMENTO, natureza: 'gasto', fluxo: -300 })
  })

  it('entrada em conta vira entrada com categoria de renda "Em processamento"', () => {
    const c = classificar(transacaoReservada(linha({ valor: 80, tipo: 'CREDIT' }), 'BANK'), [])
    expect(c).toMatchObject({ natureza: 'entrada', categoriaRenda: GRUPO_EM_PROCESSAMENTO, rendaPorRegra: false })
  })

  it('o texto neutro nunca é lido como pagamento de fatura', () => {
    const c = classificar({ ...transacaoReservada(linha(), 'BANK'), descricao: 'Pagamento de fatura do cartão' }, [])
    expect(c.natureza).toBe('gasto')
  })
})
