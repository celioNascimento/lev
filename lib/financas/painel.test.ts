import { describe, expect, it } from 'vitest'
import { montarPainel } from './painel'
import type { TransacaoBruta } from './tipos'

const t = (id: string, valor: number, data: string, categoria: string | null, descricao = 'X'): TransacaoBruta => ({
  id, descricao, valor, tipo: 'DEBIT', data, categoria, contaTipo: 'BANK',
})

describe('montarPainel', () => {
  const dados = [
    t('a', -100, '2026-11-05T15:00:00Z', 'Groceries'),
    t('b', -60, '2026-10-05T15:00:00Z', 'Groceries'),
    t('c', -30, '2026-11-06T15:00:00Z', null, 'MISTERIO LTDA'),
  ]
  it('compara cada grupo com o mês anterior', () => {
    const p = montarPainel(dados, '2026-11')
    expect(p.linhas.find((l) => l.grupo === 'Mercado')).toMatchObject({ total: 100, anterior: 60 })
    expect(p.mesAnteriorTemDados).toBe(true)
  })
  it('lista para revisar com valor positivo', () => {
    expect(montarPainel(dados, '2026-11').revisar).toEqual([{ id: 'c', descricao: 'MISTERIO LTDA', valor: 30, nota: null, ocultaAte: null }])
  })
  it('sem mês anterior, avisa que não há o que comparar', () => {
    expect(montarPainel(dados, '2026-10').mesAnteriorTemDados).toBe(false)
  })

  it('sem a configuração do cartão, a compra no cartão conta no mês em que foi feita (não no da fatura)', () => {
    const cartao = (id: string, valor: number, data: string): TransacaoBruta => ({ id, descricao: 'LOJA', valor, tipo: 'DEBIT', data, categoria: 'Groceries', contaTipo: 'CREDIT' })
    // Fecha no dia 30: a compra de 20/11 é da fatura de dezembro, e a de 02/12 é da de janeiro. Pelo mês da compra, cada uma fica no seu mês.
    const compras = [cartao('x', 80, '2026-11-20T15:00:00-03:00'), cartao('y', 25, '2026-12-02T15:00:00-03:00')]
    expect(montarPainel(compras, '2026-12').linhas.find((l) => l.grupo === 'Mercado')?.total).toBe(25)
    expect(montarPainel(compras, '2026-11').linhas.find((l) => l.grupo === 'Mercado')?.total).toBe(80)
    // Pelo caixa (como era), dezembro mostraria a fatura que vence nele.
    expect(montarPainel(compras, '2026-12', [], { fechamento: 30, vencimento: 7 }).linhas.find((l) => l.grupo === 'Mercado')?.total).toBe(80)
  })
})
