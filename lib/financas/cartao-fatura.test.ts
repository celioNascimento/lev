import { describe, expect, it } from 'vitest'
import { faturaDoCartao, limiteDoCartao, pagamentosDoCartao, transacoesDoCartao } from './cartao-fatura'
import type { PagamentoFatura } from './caixa'
import type { TransacaoBruta } from './tipos'

const CFG = { fechamento: null, vencimento: 7 }
const compra = (o: Partial<TransacaoBruta>): TransacaoBruta => ({ id: Math.random().toString(), descricao: 'LOJA', valor: 100, tipo: 'DEBIT', data: '2026-11-10T15:00:00Z', categoria: 'Shopping', contaTipo: 'CREDIT', contaId: 'nu', ...o })
const pagamento = (o: Partial<TransacaoBruta> = {}): TransacaoBruta => ({ id: 'p1', descricao: 'Pagamento de fatura', valor: -300, tipo: 'DEBIT', data: '2026-12-05T15:00:00Z', categoria: 'Transfers', contaTipo: 'BANK', contaId: 'cc', ...o })
const pag = (o: Partial<PagamentoFatura>): PagamentoFatura => ({ id: 'x', dia: '2026-12-05', valor: 1, mesPago: '2026-12', mesFatura: '2026-12', mesSugerido: '2026-12', confirmado: false, cartaoId: null, ...o })

describe('transacoesDoCartao', () => {
  it('mantém as compras do cartão pedido e as movimentações do banco, e tira as de outros cartões', () => {
    const t = [compra({ id: 'a' }), compra({ id: 'b', contaId: 'inter' }), pagamento()]
    expect(transacoesDoCartao(t, 'nu').map((x) => x.id)).toEqual(['a', 'p1'])
  })
})

describe('pagamentosDoCartao', () => {
  it('com vários cartões, só os atribuídos a ele', () => {
    const lista = [pag({ id: 'a', cartaoId: 'nu' }), pag({ id: 'b', cartaoId: 'inter' }), pag({ id: 'c' })]
    expect(pagamentosDoCartao(lista, 'nu', 2).map((p) => p.id)).toEqual(['a'])
  })
  it('com um cartão só, também os que não foram atribuídos', () => {
    const lista = [pag({ id: 'a', cartaoId: 'nu' }), pag({ id: 'c' })]
    expect(pagamentosDoCartao(lista, 'nu', 1).map((p) => p.id)).toEqual(['a', 'c'])
  })
})

describe('faturaDoCartao', () => {
  const pedido = { cartaoId: 'nu', totalCartoes: 2, mes: '2026-12', hoje: '2026-12-10', config: CFG, digitada: null }
  it('soma só as compras do cartão', () => {
    const t = [compra({ valor: 100 }), compra({ valor: 50 }), compra({ valor: 999, contaId: 'inter' })]
    expect(faturaDoCartao({ ...pedido, transacoes: t }).soma).toBe(150)
  })
  it('só fica Paga quando o pagamento é dele', () => {
    const t = [compra({}), pagamento()]
    expect(faturaDoCartao({ ...pedido, transacoes: t }).status).not.toBe('paga')
    const dele = [compra({}), pagamento({ cartaoPago: 'nu', mesFatura: '2026-12' })]
    expect(faturaDoCartao({ ...pedido, transacoes: dele }).status).toBe('paga')
    const dOutro = [compra({}), pagamento({ cartaoPago: 'inter', mesFatura: '2026-12' })]
    expect(faturaDoCartao({ ...pedido, transacoes: dOutro }).status).not.toBe('paga')
  })
})

describe('limiteDoCartao', () => {
  it('calcula o usado pelo que resta', () => {
    expect(limiteDoCartao({ limite: 6600, limiteDisponivel: 3693.59 })).toEqual({ limite: 6600, usado: 2906.41, disponivel: 3693.59 })
  })
  it('sem limite informado, não há o que mostrar', () => {
    expect(limiteDoCartao({ limite: null, limiteDisponivel: null })).toBeNull()
    expect(limiteDoCartao({ limite: 0, limiteDisponivel: 0 })).toBeNull()
  })
  it('sem o disponível, considera o limite todo livre', () => {
    expect(limiteDoCartao({ limite: 1500, limiteDisponivel: null })).toEqual({ limite: 1500, usado: 0, disponivel: 1500 })
  })
})
