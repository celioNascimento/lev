import { describe, expect, it } from 'vitest'
import { mapearConta, mapearFatura, mapearInvestimento, mapearTransacao, moedaDoValor, valorEmReais } from './mapeadores'

const AGORA = '2026-11-28T09:00:00.000Z'

describe('mapeadores', () => {
  it('conta: guarda só os 4 últimos dígitos e as datas sem hora', () => {
    const l = mapearConta(
      {
        id: 'c1', type: 'CREDIT', subtype: 'CREDIT_CARD', name: 'Cartão', marketingName: 'Gold',
        number: '5555-1234-9876', balance: 10.5, currencyCode: 'BRL', itemId: 'i',
        creditData: { creditLimit: 1000, availableCreditLimit: 400, balanceCloseDate: '2026-12-05T00:00:00Z', balanceDueDate: '2026-12-12T00:00:00Z' },
      },
      'casa', 'conx', AGORA,
    )
    expect(l.final_numero).toBe('9876')
    expect(l.nome).toBe('Gold')
    expect(l.fechamento_fatura).toBe('2026-12-05')
    expect(l.vencimento_fatura).toBe('2026-12-12')
    expect(JSON.stringify(l)).not.toContain('5555-1234')
  })

  it('conta sem número nem creditData não quebra', () => {
    const l = mapearConta({ id: 'c', type: 'BANK', subtype: 'CHECKING_ACCOUNT', name: 'CC', number: '', balance: 0, currencyCode: '', itemId: 'i' }, 'casa', 'conx', AGORA)
    expect(l.final_numero).toBeNull()
    expect(l.moeda).toBe('BRL')
    expect(l.limite_credito).toBeNull()
  })

  it('transação: mantém valor e tipo do Pluggy e usa descrição alternativa', () => {
    const l = mapearTransacao({ id: 't', description: '', descriptionRaw: 'PIX X', amount: -25.9, date: '2026-11-27T12:00:00Z', type: 'DEBIT', accountId: 'a' }, 'casa', 'conta', AGORA)
    expect(l).toMatchObject({ pluggy_id: 't', descricao: 'PIX X', valor: -25.9, tipo: 'DEBIT', conta_id: 'conta' })
  })

  it('transação do cartão: guarda o parcelamento quando o Pluggy informa', () => {
    const l = mapearTransacao(
      { id: 't', description: 'LOJA', amount: 90, date: '2026-11-27T12:00:00Z', type: 'DEBIT', accountId: 'a',
        creditCardMetadata: { installmentNumber: 2, totalInstallments: 6, totalAmount: 540, billId: 'b1' } },
      'casa', 'conta', AGORA,
    )
    expect(l).toMatchObject({ parcela_atual: 2, parcela_total: 6, valor_total_compra: 540, fatura_pluggy_id: 'b1' })
    const sem = mapearTransacao({ id: 't', description: 'X', amount: 1, date: '2026-11-27T12:00:00Z', type: 'DEBIT', accountId: 'a' }, 'casa', 'conta', AGORA)
    expect(sem).toMatchObject({ parcela_atual: null, parcela_total: null, valor_total_compra: null, fatura_pluggy_id: null, fatura_mes_previsto: null, fatura_fechamento: null })
  })
  it('guarda o mês e o fechamento da fatura quando o Pluggy informa', () => {
    const t = { id: 'x', description: 'LOJA', amount: 10, date: '2026-11-10T12:00:00.000Z', type: 'DEBIT', accountId: 'a',
      creditCardMetadata: { billForecastDate: '2026-12', billClosingDate: '2026-11-30T00:00:00.000Z' } }
    expect(mapearTransacao(t, 'casa', 'conta', 'agora')).toMatchObject({ fatura_mes_previsto: '2026-12', fatura_fechamento: '2026-11-30' })
    const ruim = { ...t, creditCardMetadata: { billForecastDate: 'lixo' } }
    expect(mapearTransacao(ruim, 'casa', 'conta', 'agora').fatura_mes_previsto).toBeNull()
  })

  it('fatura e investimento mapeiam os campos esperados', () => {
    const f = mapearFatura({ id: 'f', dueDate: '2026-12-10T00:00:00Z', totalAmount: 300, totalAmountCurrencyCode: 'BRL' }, 'casa', 'conta', AGORA)
    expect(f).toMatchObject({ vencimento: '2026-12-10', valor_total: 300, fechamento: null })
    const i = mapearInvestimento({ id: 'i', name: 'CDB', type: 'FIXED_INCOME', balance: 100, amountOriginal: 90, amountProfit: 10, itemId: 'x' }, 'casa', 'conx', AGORA)
    expect(i).toMatchObject({ saldo: 100, valor_aplicado: 90, lucro: 10, conexao_id: 'conx' })
  })

  describe('valor em reais de compra internacional', () => {
    const base = { id: 'v', description: 'Vercel Inc.', date: '2026-11-26T14:13:03Z', type: 'DEBIT', accountId: 'a' }
    it('em dólar com o valor convertido: vale o convertido (US$ 20,00 -> R$ 119,49)', () => {
      expect(valorEmReais({ amount: 20, currencyCode: 'USD', amountInAccountCurrency: 119.49 })).toBe(119.49)
      expect(mapearTransacao({ ...base, amount: 20, currencyCode: 'USD', amountInAccountCurrency: 119.49 }, 'casa', 'conta', AGORA).valor).toBe(119.49)
    })
    it('moeda gravada: dólar só enquanto o valor não foi convertido; convertido ou em reais é BRL', () => {
      expect(moedaDoValor({ amount: 20, currencyCode: 'USD' })).toBe('USD')
      expect(moedaDoValor({ amount: 20, currencyCode: 'USD', amountInAccountCurrency: 119.49 })).toBe('BRL')
      expect(moedaDoValor({ amount: 50, currencyCode: 'BRL' })).toBe('BRL')
      expect(moedaDoValor({ amount: 50 })).toBe('BRL')
      expect(mapearTransacao({ ...base, amount: 20, currencyCode: 'USD' }, 'casa', 'conta', AGORA).moeda).toBe('USD')
    })
    it('mantém o sinal do valor original (estorno em dólar)', () => {
      expect(valorEmReais({ amount: -20, currencyCode: 'USD', amountInAccountCurrency: 119.49 })).toBe(-119.49)
      expect(valorEmReais({ amount: -20, currencyCode: 'USD', amountInAccountCurrency: -119.49 })).toBe(-119.49)
    })
    it('em dólar sem o valor convertido (pendente): fica o valor original', () => {
      expect(valorEmReais({ amount: 20, currencyCode: 'USD' })).toBe(20)
      expect(valorEmReais({ amount: 20, currencyCode: 'USD', amountInAccountCurrency: null })).toBe(20)
      expect(valorEmReais({ amount: 20, currencyCode: 'USD', amountInAccountCurrency: 0 })).toBe(20)
    })
    it('compra em reais ou sem moeda informada não muda, mesmo com o campo preenchido', () => {
      expect(valorEmReais({ amount: 50, currencyCode: 'BRL', amountInAccountCurrency: 99 })).toBe(50)
      expect(valorEmReais({ amount: 50, amountInAccountCurrency: 99 })).toBe(50)
      expect(valorEmReais({ amount: -25.9, currencyCode: 'BRL' })).toBe(-25.9)
    })
  })
})
