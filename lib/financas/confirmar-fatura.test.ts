import { describe, expect, it } from 'vitest'
import { faturasParaConfirmar, itensDaConfirmacao, marcadasIniciais, resumirConfirmacao, trocasDaConfirmacao, type ItemConfirmacao, type PedidoPendencia } from './confirmar-fatura'
import type { ConfigFatura } from './fatura'
import type { TransacaoBruta } from './tipos'

// Dados inventados; nada de valores reais no repositório.

const CFG: ConfigFatura = { fechamento: 30, vencimento: 7 }

describe('faturasParaConfirmar', () => {
  const base = (o: Partial<PedidoPendencia> = {}): PedidoPendencia => ({
    cartoes: [{ id: 'nu', fechamento: null, vencimento: null, faturaAtual: 100 }],
    casa: CFG,
    porCartao: {},
    faturas: [],
    pagas: [],
    hoje: '2026-11-30',
    ...o,
  })

  it('no dia do fechamento a fatura que vence em dezembro espera confirmação', () => {
    expect(faturasParaConfirmar(base())).toEqual([{ contaId: 'nu', mes: '2026-12', fechamento: '2026-11-30' }])
  })
  it('continua pendente até o vencimento', () => {
    expect(faturasParaConfirmar(base({ hoje: '2026-12-03' }))).toHaveLength(1)
    expect(faturasParaConfirmar(base({ hoje: '2026-12-07' }))).toHaveLength(1)
  })
  it('antes do fechamento não há nada a confirmar', () => {
    expect(faturasParaConfirmar(base({ hoje: '2026-11-29' }))).toEqual([])
  })
  it('depois do vencimento a cobrança acaba (a próxima fatura ainda não fechou)', () => {
    expect(faturasParaConfirmar(base({ hoje: '2026-12-08' }))).toEqual([])
    expect(faturasParaConfirmar(base({ hoje: '2026-12-29' }))).toEqual([])
    expect(faturasParaConfirmar(base({ hoje: '2026-12-30' }))).toEqual([{ contaId: 'nu', mes: '2027-01', fechamento: '2026-12-30' }])
  })
  it('some quando o total do app já foi digitado ou a fatura foi marcada como paga', () => {
    expect(faturasParaConfirmar(base({ faturas: [{ contaId: 'nu', mes: '2026-12', fechamento: null }] }))).toEqual([])
    expect(faturasParaConfirmar(base({ pagas: [{ contaId: 'nu', mes: '2026-12' }] }))).toEqual([])
  })
  it('total de outro mês ou de outro cartão não esconde a pendência', () => {
    expect(faturasParaConfirmar(base({ faturas: [{ contaId: 'nu', mes: '2026-11', fechamento: null }, { contaId: 'outro', mes: '2026-12', fechamento: null }] }))).toHaveLength(1)
  })
  it('cartão sem saldo ou sem id não cobra confirmação', () => {
    expect(faturasParaConfirmar(base({ cartoes: [{ id: 'nu', fechamento: null, vencimento: null, faturaAtual: 0 }] }))).toEqual([])
    expect(faturasParaConfirmar(base({ cartoes: [{ fechamento: null, vencimento: null, faturaAtual: 100 }] }))).toEqual([])
  })
  it('usa as datas próprias do cartão no lugar das da casa', () => {
    const hoje = '2026-10-30'
    expect(faturasParaConfirmar(base({ hoje }))).toHaveLength(1) // a casa fecha dia 30
    expect(faturasParaConfirmar(base({ hoje, porCartao: { nu: { fechamento: null, vencimento: 7 } } }))).toEqual([]) // o cartão fecha no último dia (31/10)
  })
  it('o fechamento do Pluggy vale mais que a configuração', () => {
    const r = faturasParaConfirmar(base({ hoje: '2026-11-20', cartoes: [{ id: 'nu', fechamento: '2026-11-18', vencimento: '2026-11-26', faturaAtual: 10 }] }))
    expect(r).toEqual([{ contaId: 'nu', mes: '2026-11', fechamento: '2026-11-18' }])
  })
  it('cada cartão é avaliado sozinho', () => {
    const r = faturasParaConfirmar(base({
      cartoes: [{ id: 'a', fechamento: null, vencimento: null, faturaAtual: 10 }, { id: 'b', fechamento: null, vencimento: null, faturaAtual: 10 }],
      faturas: [{ contaId: 'a', mes: '2026-12', fechamento: null }],
    }))
    expect(r.map((f) => f.contaId)).toEqual(['b'])
  })
})

let n = 0
const compra = (dia: string, valor: number, extra: Partial<TransacaoBruta> = {}): TransacaoBruta => ({
  id: `c${n++}`, descricao: `LOJA ${dia}`, valor, tipo: 'DEBIT', data: `${dia}T15:00:00Z`, categoria: 'Shopping', contaTipo: 'CREDIT', contaId: 'nu', ...extra,
})

describe('itensDaConfirmacao: hora', () => {
  it('cada compra traz a hora e, no mesmo dia, a mais tarde vem primeiro', () => {
    const t = [compra('2026-11-27', 1, { data: '2026-11-27T10:04:00-03:00' }), compra('2026-11-27', 2, { data: '2026-11-27T22:30:00-03:00' }), compra('2026-11-27', 3, { data: '2026-11-27T01:13:00-03:00' })]
    const { itens } = itensDaConfirmacao(t, '2026-12', CFG)
    expect(itens.map((i) => i.hora)).toEqual(['22:30', '10:04', '01:13'])
  })
  it('compra lançada à mão fica sem hora', () => {
    const { itens } = itensDaConfirmacao([compra('2026-11-27', 1, { manual: true })], '2026-12', CFG)
    expect(itens[0].hora).toBeNull()
  })
})

describe('itensDaConfirmacao', () => {
  it('lista as compras de 3 dias antes a 3 dias depois do fechamento, da mais nova para a mais antiga', () => {
    const t = [compra('2026-11-26', 1), compra('2026-11-27', 2), compra('2026-11-29', 3), compra('2026-11-30', 4), compra('2026-12-03', 5), compra('2026-12-04', 6)]
    const { fechamento, itens } = itensDaConfirmacao(t, '2026-12', CFG)
    expect(fechamento).toBe('2026-11-30')
    expect(itens.map((i) => i.valor)).toEqual([5, 4, 3, 2])
  })
  it('compra feita no dia do fechamento vai para a próxima fatura', () => {
    const { itens } = itensDaConfirmacao([compra('2026-11-29', 10), compra('2026-11-30', 20)], '2026-12', CFG)
    expect(itens.find((i) => i.valor === 10)?.atual).toBe('2026-12')
    expect(itens.find((i) => i.valor === 20)?.atual).toBe('2027-01')
  })
  it('só entram compras do cartão (gasto ou estorno), não pagamentos nem a conta do banco', () => {
    const t = [
      compra('2026-11-28', 10),
      compra('2026-11-28', -20, { tipo: 'CREDIT' }),
      compra('2026-11-28', -500, { tipo: 'CREDIT', categoria: 'Credit card payment', descricao: 'Pagamento recebido' }),
      compra('2026-11-28', 99, { contaTipo: 'BANK' }),
    ]
    const { itens } = itensDaConfirmacao(t, '2026-12', CFG)
    expect(itens.map((i) => i.valor).sort((a, b) => a - b)).toEqual([-20, 10])
  })
  it('mostra a escolha antiga da pessoa e a fatura que a regra daria', () => {
    const t = [compra('2026-11-29', 10, { faturaMes: '2027-01', faturaAjustada: true })]
    const [i] = itensDaConfirmacao(t, '2026-12', CFG).itens
    expect(i).toMatchObject({ atual: '2027-01', padrao: '2026-12', ajustada: true })
  })
  it('o mês que o Pluggy informa vale como "atual", mas a regra continua sendo o "padrão"', () => {
    const t = [compra('2026-11-30', 10, { faturaMes: '2026-12' })]
    const [i] = itensDaConfirmacao(t, '2026-12', CFG).itens
    expect(i).toMatchObject({ atual: '2026-12', padrao: '2027-01', ajustada: false })
  })
  it('compra que está em fatura sem relação com esta não aparece', () => {
    expect(itensDaConfirmacao([compra('2026-11-29', 10, { faturaMes: '2026-11', faturaAjustada: true })], '2026-12', CFG).itens).toEqual([])
  })
  it('usa o fechamento digitado do mês, quando houver', () => {
    const config: ConfigFatura = { ...CFG, fechamentos: { '2026-12': '2026-12-02' } }
    const { fechamento, itens } = itensDaConfirmacao([compra('2026-11-30', 10), compra('2026-12-02', 20)], '2026-12', config)
    expect(fechamento).toBe('2026-12-02')
    expect(itens.find((i) => i.valor === 10)?.atual).toBe('2026-12')
    expect(itens.find((i) => i.valor === 20)?.atual).toBe('2027-01')
  })
  it('marcadasIniciais são as que já estão nesta fatura', () => {
    const { itens } = itensDaConfirmacao([compra('2026-11-29', 10), compra('2026-11-30', 20)], '2026-12', CFG)
    expect([...marcadasIniciais(itens, '2026-12')]).toEqual([itens.find((i) => i.valor === 10)!.id])
  })
})

const item = (id: string, valor: number, atual: string, padrao = atual, ajustada = false): ItemConfirmacao => ({ id, descricao: id, valor, dia: '2026-11-29', atual, padrao, ajustada })

describe('resumirConfirmacao', () => {
  const itens = [item('A', 100, '2026-12'), item('B', 50, '2026-12'), item('C', 30, '2027-01')]
  const ini = new Set(['A', 'B'])
  const resumo = (marcadas: Set<string>, totalApp: number | null) => resumirConfirmacao({ somaFatura: 1000, itens, mes: '2026-12', marcadas, totalApp })

  it('sem mexer nos tiques, a soma é a que o Levia já contava', () => {
    expect(resumo(ini, null)).toEqual({ soma: 1000, diferenca: null, situacao: 'sem_total' })
  })
  it('desmarcar tira a compra da soma; marcar põe', () => {
    expect(resumo(new Set(['A']), null).soma).toBe(950)
    expect(resumo(new Set(['A', 'B', 'C']), null).soma).toBe(1030)
  })
  it('compara com o total do app', () => {
    expect(resumo(ini, 1000)).toMatchObject({ diferenca: 0, situacao: 'confere' })
    expect(resumo(ini, 1099.49)).toMatchObject({ diferenca: 99.49, situacao: 'falta' })
    expect(resumo(new Set(['A', 'B', 'C']), 1000)).toMatchObject({ diferenca: -30, situacao: 'sobra' })
  })
  it('chega ao total do app ticando a compra certa', () => {
    expect(resumo(new Set(['A', 'B', 'C']), 1030)).toMatchObject({ situacao: 'confere' })
  })
  it('estorno diminui a soma', () => {
    const r = resumirConfirmacao({ somaFatura: 100, itens: [item('E', -20, '2026-12')], mes: '2026-12', marcadas: new Set(), totalApp: null })
    expect(r.soma).toBe(120)
  })
  it('não acumula erro de centavos', () => {
    const r = resumirConfirmacao({ somaFatura: 0.1, itens: [item('X', 0.2, '2027-01')], mes: '2026-12', marcadas: new Set(['X']), totalApp: 0.3 })
    expect(r).toMatchObject({ soma: 0.3, situacao: 'confere' })
  })
})

describe('trocasDaConfirmacao', () => {
  const MES = '2026-12'
  it('sem mexer, não grava nada', () => {
    const itens = [item('A', 1, MES), item('C', 2, '2027-01')]
    expect(trocasDaConfirmacao(itens, marcadasIniciais(itens, MES), MES)).toEqual([])
  })
  it('desmarcar manda a compra para a próxima fatura', () => {
    expect(trocasDaConfirmacao([item('A', 1, MES)], new Set(), MES)).toEqual([{ transacaoId: 'A', mes: '2027-01' }])
  })
  it('marcar traz a compra para esta fatura', () => {
    expect(trocasDaConfirmacao([item('C', 2, '2027-01')], new Set(['C']), MES)).toEqual([{ transacaoId: 'C', mes: MES }])
  })
  it('voltar ao que a regra daria apaga a escolha antiga em vez de gravar outra', () => {
    expect(trocasDaConfirmacao([item('A', 1, '2027-01', MES, true)], new Set(['A']), MES)).toEqual([{ transacaoId: 'A', mes: null }])
    expect(trocasDaConfirmacao([item('A', 1, MES, '2027-01', true)], new Set(), MES)).toEqual([{ transacaoId: 'A', mes: null }])
  })
  it('se havia escolha mas o destino não é o da regra, grava o destino', () => {
    expect(trocasDaConfirmacao([item('A', 1, MES, MES, true)], new Set(), MES)).toEqual([{ transacaoId: 'A', mes: '2027-01' }])
  })
  it('se a fatura atual veio do Pluggy (não é escolha), a troca para o padrão precisa ser gravada', () => {
    expect(trocasDaConfirmacao([item('A', 1, MES, '2027-01', false)], new Set(), MES)).toEqual([{ transacaoId: 'A', mes: '2027-01' }])
  })
})

describe('itensDaConfirmacao: compra em dólar estimada', () => {
  const dolar = (o: Partial<TransacaoBruta> = {}): TransacaoBruta => ({
    id: 'usd', descricao: 'Loja Dólar', valor: 119, tipo: 'DEBIT', data: '2026-11-28T15:00:00+00:00', categoria: null, contaTipo: 'CREDIT', parcela: null,
    faturaMes: null, faturaAjustada: false, nota: null, manual: false, interna: false, renda: false, mesFatura: null, cartaoPago: null,
    estimativa: { moeda: 'USD', original: 20, cotacao: 5.95 }, ...o,
  } as TransacaoBruta)

  it('leva a estimativa para o item', () => {
    const { itens } = itensDaConfirmacao([dolar()], '2026-12', CFG)
    expect(itens).toHaveLength(1)
    expect(itens[0]).toMatchObject({ valor: 119, estimativa: { moeda: 'USD', original: 20, cotacao: 5.95 } })
  })
  it('sem cotação (valor 0) continua na lista, para a pessoa ver que existe', () => {
    const { itens } = itensDaConfirmacao([dolar({ valor: 0, estimativa: { moeda: 'USD', original: 20, cotacao: null } })], '2026-12', CFG)
    expect(itens).toHaveLength(1)
    expect(itens[0].valor).toBe(0)
  })
})
