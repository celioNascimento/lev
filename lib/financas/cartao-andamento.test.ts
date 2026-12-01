import { describe, expect, it } from 'vitest'
import { cartaoEmAndamento, mesEmAndamento } from './cartao-andamento'
import type { ConfigFatura } from './fatura'
import type { TransacaoBruta } from './tipos'

const CFG: ConfigFatura = { fechamento: 30, vencimento: 7 }
const compra = (id: string, data: string, valor: number, descricao = 'LOJA'): TransacaoBruta => ({ id, descricao, valor, tipo: 'DEBIT', data, categoria: 'Groceries', contaTipo: 'CREDIT' })

describe('mesEmAndamento', () => {
  it('depois do fechamento e antes do vencimento, é a fatura seguinte à "aberta" do calendário', () => {
    expect(mesEmAndamento('2026-12-01', CFG)).toBe('2027-01')
    expect(mesEmAndamento('2026-12-07', CFG)).toBe('2027-01')
  })
  it('no dia do fechamento já conta a seguinte (a compra do dia vai para a próxima)', () => {
    expect(mesEmAndamento('2026-11-30', CFG)).toBe('2027-01')
  })
  it('antes do fechamento, é a que vence no próximo vencimento', () => {
    expect(mesEmAndamento('2026-11-15', CFG)).toBe('2026-12')
    expect(mesEmAndamento('2026-12-15', CFG)).toBe('2027-01')
  })
  it('usa o fechamento digitado do mês (caso real: dezembro fechou 28/11)', () => {
    expect(mesEmAndamento('2026-11-29', { ...CFG, fechamentos: { '2026-12': '2026-11-28' } })).toBe('2027-01')
  })
})

describe('cartaoEmAndamento', () => {
  it('soma e lista só as compras da fatura em andamento, da mais recente para a mais antiga', () => {
    const dados = [
      compra('a', '2026-11-20T15:00:00-03:00', 100), // fatura de dezembro: fora
      compra('b', '2026-12-02T10:00:00-03:00', 30, 'PADARIA'),
      compra('c', '2026-12-01T10:00:00-03:00', 70.5, 'POSTO'),
    ]
    const r = cartaoEmAndamento(dados, '2026-12-03', CFG)
    expect(r.mes).toBe('2027-01')
    expect(r.fecha).toBe('2026-12-30')
    expect(r.vence).toBe('2027-01-07')
    expect(r.total).toBe(100.5)
    expect(r.quantidade).toBe(2)
    expect(r.porDia.map((d) => d.dia)).toEqual(['2026-12-02', '2026-12-01'])
  })
  it('sem compras ainda, vem zerado', () => {
    const r = cartaoEmAndamento([compra('a', '2026-11-20T15:00:00-03:00', 100)], '2026-12-01', CFG)
    expect(r.total).toBe(0)
    expect(r.quantidade).toBe(0)
  })
})
