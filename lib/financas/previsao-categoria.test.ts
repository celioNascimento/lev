import { describe, expect, it } from 'vitest'
import { origemDaCategoria } from './previsao-categoria'
import { montarPrevisao } from './previsao'
import type { TransacaoBruta } from './tipos'

const CAIXA = { fechamento: 30, vencimento: 7 }
let n = 0
const tx = (o: Partial<TransacaoBruta>): TransacaoBruta => ({ id: `o${n++}`, descricao: 'X', valor: -100, tipo: 'DEBIT', data: '2026-09-10T15:00:00Z', categoria: 'Groceries', contaTipo: 'BANK', ...o })
const cartao = (o: Partial<TransacaoBruta>) => tx({ contaTipo: 'CREDIT', valor: 100, ...o })

const dados = [
  tx({ data: '2026-08-10T15:00:00Z' }),
  tx({ valor: -200, data: '2026-09-10T15:00:00Z' }),
  tx({ valor: -400, data: '2026-10-10T15:00:00Z' }),
  // Sofá parcelado: 3/4 na fatura de novembro, então 4/4 chega em dezembro
  cartao({ descricao: 'Sofá 3/4', valor: 250, data: '2026-10-20T15:00:00Z', categoria: 'Houseware' }),
  // compras já feitas para a fatura de dezembro (compra depois do fechamento de 30/11? não: dia 12/11 cai em dezembro)
  cartao({ descricao: 'Jantar', valor: 120, data: '2026-11-12T15:00:00Z', categoria: 'Groceries' }),
  cartao({ descricao: 'Feira', valor: 60, data: '2026-11-14T15:00:00Z', categoria: 'Groceries' }),
]

describe('origemDaCategoria', () => {
  it('lista as compras já feitas na fatura, as parcelas e a média, e os três pedaços somam o total', () => {
    const o = origemDaCategoria(dados, '2026-12', '2026-11', 'Mercado', [], CAIXA)
    expect(o.comprasFeitas.map((c) => c.descricao)).toEqual(['Jantar', 'Feira'])
    expect(o.totalComprasFeitas).toBe(180)
    expect(o.mediaConta).toBe(300)
    expect(o.total).toBe(Math.round((o.totalParcelas + o.totalComprasFeitas + o.mediaConta + o.mediaCartao) * 100) / 100)
  })

  it('o total bate com a linha da lista de previsão, para todas as categorias', () => {
    const previsao = montarPrevisao(dados, '2026-12', '2026-11', [], null, CAIXA)
    for (const l of previsao.porGrupo) expect(origemDaCategoria(dados, '2026-12', '2026-11', l.grupo, [], CAIXA).total).toBe(l.total)
  })

  it('mostra a parcela que chega no mês, na categoria dela', () => {
    const o = origemDaCategoria(dados, '2026-12', '2026-11', 'Casa e contas', [], CAIXA)
    expect(o.parcelas).toHaveLength(1)
    expect(o.parcelas[0]).toMatchObject({ descricao: 'Sofá', atual: 4, total: 4, valor: 250 })
    expect(o.totalParcelas).toBe(250)
  })

  it('sem as datas do cartão não há compras já feitas, e categoria sem previsão devolve zeros', () => {
    expect(origemDaCategoria(dados, '2026-12', '2026-11', 'Mercado').comprasFeitas).toEqual([])
    expect(origemDaCategoria(dados, '2026-12', '2026-11', 'Viagem', [], CAIXA)).toMatchObject({ total: 0, parcelas: [], comprasFeitas: [], mediaConta: 0, mediaCartao: 0 })
  })
})
