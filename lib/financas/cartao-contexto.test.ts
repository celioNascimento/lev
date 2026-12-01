import { describe, expect, it } from 'vitest'
import { contextoDoCartao } from './cartao-contexto'

const cartao = { id: 'c', fechamento: null, vencimento: null }
const base = { cartao, casa: { fechamento: 30, vencimento: 7 }, porCartao: undefined, faturas: [], hojeDia: '2026-11-30' }

describe('contextoDoCartao', () => {
  it('sem mês pedido abre a fatura aberta (vence em dezembro depois do fechamento de 30/11)', () => {
    const r = contextoDoCartao({ ...base, mesPedido: undefined })
    expect(r.aberta).toBe('2026-12')
    expect(r.mes).toBe('2026-12')
    expect(r.config.fechamento).toBe(30)
  })
  it('mês pedido válido e antigo vale', () => {
    expect(contextoDoCartao({ ...base, mesPedido: '2026-10' }).mes).toBe('2026-10')
  })
  it('mês inválido volta para a aberta', () => {
    expect(contextoDoCartao({ ...base, mesPedido: 'lixo' }).mes).toBe('2026-12')
  })
  it('as datas próprias do cartão valem mais que as da casa', () => {
    expect(contextoDoCartao({ ...base, porCartao: { fechamento: 10, vencimento: 17 }, mesPedido: undefined }).config).toMatchObject({ fechamento: 10, vencimento: 17 })
  })
  it('o fechamento digitado de uma fatura entra na configuração', () => {
    const r = contextoDoCartao({ ...base, faturas: [{ mes: '2026-12', fechamento: '2026-11-29' }], mesPedido: undefined })
    expect(r.config.fechamentos).toEqual({ '2026-12': '2026-11-29' })
  })
  it('na conferência (ateAberta) um mês futuro volta para a aberta; na tela do cartão ele vale', () => {
    expect(contextoDoCartao({ ...base, mesPedido: '2027-02', ateAberta: true }).mes).toBe('2026-12')
    expect(contextoDoCartao({ ...base, mesPedido: '2027-02' }).mes).toBe('2027-02')
  })
})
