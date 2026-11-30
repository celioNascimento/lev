import { describe, expect, it } from 'vitest'
import { conferirLancamentos } from './conferencia'
import type { TransacaoBruta } from './tipos'

const HOJE = '2026-11-28'
let n = 0
const t = (o: Partial<TransacaoBruta>): TransacaoBruta => ({
  id: `t${++n}`, descricao: 'Mercado', valor: -10, tipo: 'DEBIT', data: '2026-11-10T12:00:00-03:00', categoria: null, contaTipo: 'BANK', ...o,
})
const tipos = (l: TransacaoBruta[]) => conferirLancamentos(l, HOJE).map((a) => a.tipo)

describe('conferirLancamentos: repetidas com hora', () => {
  it('o aviso mostra a hora de cada lançamento, para distinguir compras diferentes', () => {
    const a = t({ contaTipo: 'CREDIT', valor: 18.8, descricao: 'Viacampo', data: '2026-11-22T16:06:00-03:00' })
    const b = t({ contaTipo: 'CREDIT', valor: 18.8, descricao: 'Viacampo', data: '2026-11-22T17:23:00-03:00' })
    const [alerta] = conferirLancamentos([b, a], HOJE)
    expect(alerta.tipo).toBe('duplicada')
    expect(alerta.motivo).toContain('(às 16:06, 17:23)')
    expect(alerta.itens.map((i) => i.hora).sort()).toEqual(['16:06', '17:23'])
  })
  it('com lançamento manual no grupo, não mostra horas (a data manual é só o dia)', () => {
    const a = t({ contaTipo: 'CREDIT', valor: 5, data: '2026-11-22T16:06:00-03:00' })
    const m = t({ contaTipo: 'CREDIT', valor: 5, data: '2026-11-22T12:00:00-03:00', manual: true })
    const r = conferirLancamentos([a, m], HOJE)
    expect(r.every((x) => x.tipo !== 'duplicada' || !x.motivo.includes('(às'))).toBe(true)
  })
})

describe('conferirLancamentos', () => {
  it('não acusa nada em lançamentos normais', () => {
    expect(tipos([t({}), t({ valor: 50, tipo: 'CREDIT' }), t({ contaTipo: 'CREDIT', valor: 30 }), t({ contaTipo: 'CREDIT', valor: -5, tipo: 'CREDIT', descricao: 'Estorno' })])).toEqual([])
  })
  it('acusa sinal incoerente em conta e em cartão', () => {
    expect(tipos([t({ valor: 10 })])).toEqual(['sinal'])
    expect(tipos([t({ contaTipo: 'CREDIT', valor: -30 })])).toEqual(['sinal'])
  })
  it('acusa valor zerado e data futura', () => {
    expect(tipos([t({ valor: 0 })])).toEqual(['valor_zero'])
    expect(tipos([t({ data: '2026-12-02T12:00:00-03:00' })])).toEqual(['data_futura'])
  })
  it('acusa repetidas no mesmo dia, mas não em dias ou valores diferentes', () => {
    expect(tipos([t({}), t({})])).toEqual(['duplicada'])
    expect(tipos([t({}), t({ data: '2026-11-11T12:00:00-03:00' }), t({ valor: -11 })])).toEqual([])
  })
  it('uma observação tira a compra da lista', () => {
    expect(tipos([t({ nota: 'duas compras mesmo' }), t({})])).toEqual([])
    expect(tipos([t({ valor: 10, nota: 'ok' })])).toEqual([])
  })
  it('pagamento de fatura com par não acusa; sem par acusa', () => {
    const conta = t({ descricao: 'Pagamento de fatura', valor: -100, categoria: 'Transfers' })
    const cartao = t({ descricao: 'Pagamento recebido', valor: -100, tipo: 'CREDIT', contaTipo: 'CREDIT', categoria: 'Credit card payment', data: '2026-11-11T12:00:00-03:00' })
    const antigo = t({ contaTipo: 'CREDIT', valor: 5, data: '2026-10-01T12:00:00-03:00' })
    expect(tipos([conta, cartao, antigo])).toEqual([])
    expect(tipos([conta, antigo])).toEqual(['pagamento_sem_par'])
    expect(tipos([cartao, t({})])).toEqual(['pagamento_sem_par'])
  })
  it('não cobra par de pagamento anterior aos dados do cartão', () => {
    const conta = t({ descricao: 'Pagamento de fatura', valor: -100, categoria: 'Transfers', data: '2026-08-01T12:00:00-03:00' })
    expect(tipos([conta, t({ contaTipo: 'CREDIT', valor: 5 })])).toEqual([])
  })
})
