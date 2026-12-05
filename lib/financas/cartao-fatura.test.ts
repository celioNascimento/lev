import { describe, expect, it } from 'vitest'
import { faturaDoCartao, faturaEmAbertoDaCasa, limiteDoCartao, pagamentosDoCartao, proximaFatura, transacoesDoCartao, valorDaFatura } from './cartao-fatura'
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
  it('fica Paga quando a pessoa marcou o pagamento à mão, sem lançamento no banco', () => {
    const t = [compra({})]
    expect(faturaDoCartao({ ...pedido, transacoes: t }).status).not.toBe('paga')
    expect(faturaDoCartao({ ...pedido, transacoes: t, pagaManual: true }).status).toBe('paga')
    expect(faturaDoCartao({ ...pedido, transacoes: t, pagaManual: false }).status).not.toBe('paga')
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

describe('valorDaFatura', () => {
  const lida = { mes: '2026-12', totalApp: null, fechamento: '2026-11-30', vencimento: '2026-12-07', soma: 2713.33, diferenca: null, situacao: 'sem_total' as const, status: 'aberta' as const, compras: [], vizinhas: [] }
  it('o total digitado do app manda', () => {
    expect(valorDaFatura({ ...lida, totalApp: 3472.86, diferenca: 759.53, situacao: 'falta' }, 3405.96)).toEqual({ valor: 3472.86, origem: 'app', diferenca: 759.53 })
  })
  it('sem total digitado, vale o saldo do banco e a diferença é para as compras do Levia', () => {
    expect(valorDaFatura(lida, 3405.96)).toEqual({ valor: 3405.96, origem: 'banco', diferenca: 692.63 })
  })
  it('sem os dois (ou com saldo zerado), é a soma do Levia', () => {
    expect(valorDaFatura(lida)).toEqual({ valor: 2713.33, origem: 'lev', diferenca: null })
    expect(valorDaFatura(lida, 0).origem).toBe('lev')
  })
})

describe('valor da fatura depois do fechamento', () => {
  const C30 = { fechamento: 30, vencimento: 7 }
  const base = { cartaoId: 'nu', totalCartoes: 1, mes: '2026-12', config: C30, digitada: null }
  // Compras de 14/11 e 20/11 são da fatura de dezembro; a de 01/12 já é da de janeiro.
  const t = [compra({ valor: 100, data: '2026-11-14T15:00:00Z' }), compra({ valor: 200, data: '2026-11-20T15:00:00Z' }), compra({ valor: 40, data: '2026-12-01T15:00:00Z' })]

  it('antes do fechamento, o saldo do banco vale como a fatura', () => {
    const c = faturaDoCartao({ ...base, transacoes: t, hoje: '2026-11-29' })
    expect(c.status).toBe('aberta')
    expect(valorDaFatura(c, 340)).toMatchObject({ valor: 340, origem: 'banco' })
  })
  it('depois do fechamento, o saldo (que já tem a compra de 01/12) é ignorado: vale a soma do Levia', () => {
    const c = faturaDoCartao({ ...base, transacoes: t, hoje: '2026-12-03' })
    expect(c.status).toBe('fechada')
    expect(c.soma).toBe(300)
    expect(valorDaFatura(c, 340)).toMatchObject({ valor: 300, origem: 'lev' })
  })
  it('depois do fechamento, o total digitado do app manda', () => {
    const c = faturaDoCartao({ ...base, transacoes: t, hoje: '2026-12-03', digitada: { total: 310, fechamento: null, vencimento: null } })
    expect(valorDaFatura(c, 340)).toMatchObject({ valor: 310, origem: 'app' })
  })
})

describe('proximaFatura', () => {
  const fechada = { mes: '2026-12', totalApp: 3402.86, fechamento: '2026-11-30', vencimento: '2026-12-07', soma: 3303.37, diferenca: 99.49, situacao: 'falta' as const, status: 'fechada' as const, compras: [], vizinhas: [] }
  it('é o limite usado menos a fatura fechada, no mês seguinte', () => {
    expect(proximaFatura(fechada, 3472.86)).toEqual({ mes: '2027-01', valor: 70 })
  })
  it('sem o total confirmado, não calcula: a soma do Levia carregaria a diferença', () => {
    expect(proximaFatura({ ...fechada, totalApp: null, diferenca: null, situacao: 'sem_total' }, 3472.86)).toBeNull()
  })
  it('fatura ainda aberta ou já paga não tem "próxima"', () => {
    expect(proximaFatura({ ...fechada, status: 'aberta' }, 3472.86)).toBeNull()
    expect(proximaFatura({ ...fechada, status: 'paga' }, 3472.86)).toBeNull()
  })
  it('sem limite informado ou sem sobra, não mostra', () => {
    expect(proximaFatura(fechada, null)).toBeNull()
    expect(proximaFatura(fechada, 3402.86)).toBeNull()
    expect(proximaFatura(fechada, 3300)).toBeNull()
  })
  it('arredonda centavos', () => {
    expect(proximaFatura(fechada, 3402.86 + 0.1 + 0.2)?.valor).toBe(0.3)
  })
})

describe('faturaEmAbertoDaCasa', () => {
  const C30 = { fechamento: 30, vencimento: 7 }
  const t = [compra({ valor: 100, data: '2026-11-14T15:00:00Z' }), compra({ valor: 40, data: '2026-12-01T15:00:00Z' })]
  const pedido = { transacoes: t, mes: '2026-12', config: C30, digitadas: [] }
  it('sem cartão, não há fatura', () => {
    expect(faturaEmAbertoDaCasa({ ...pedido, cartoes: [], hoje: '2026-12-03' })).toBeNull()
  })
  it('depois do fechamento usa a soma do Levia, não o saldo que mistura a próxima fatura', () => {
    expect(faturaEmAbertoDaCasa({ ...pedido, cartoes: [{ id: 'nu', faturaAtual: 140 }], hoje: '2026-12-03' })).toBe(100)
  })
  it('antes do fechamento usa o saldo do banco', () => {
    expect(faturaEmAbertoDaCasa({ ...pedido, cartoes: [{ id: 'nu', faturaAtual: 105 }], hoje: '2026-11-29' })).toBe(105)
  })
  it('o total digitado manda e os cartões somam', () => {
    const digitadas = [{ contaId: 'nu', mes: '2026-12', total: 300, fechamento: null, vencimento: null }]
    const r = faturaEmAbertoDaCasa({ ...pedido, digitadas, cartoes: [{ id: 'nu', faturaAtual: 105 }, { id: 'inter', faturaAtual: 50 }], hoje: '2026-11-29' })
    expect(r).toBe(350)
  })
  it('fatura já paga à mão não entra: não há mais o que pagar', () => {
    const cartoes = [{ id: 'nu', faturaAtual: 105 }, { id: 'inter', faturaAtual: 50 }]
    const pagas = [{ contaId: 'nu', mes: '2026-12' }]
    expect(faturaEmAbertoDaCasa({ ...pedido, cartoes, pagas, hoje: '2026-11-29' })).toBe(50)
    expect(faturaEmAbertoDaCasa({ ...pedido, cartoes: [cartoes[0]], pagas, hoje: '2026-11-29' })).toBe(0)
    // pagar outro mês não esconde esta fatura
    expect(faturaEmAbertoDaCasa({ ...pedido, cartoes: [cartoes[0]], pagas: [{ contaId: 'nu', mes: '2026-11' }], hoje: '2026-11-29' })).toBe(105)
  })
})
