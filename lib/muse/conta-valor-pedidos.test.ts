import { describe, expect, it } from 'vitest'
import type { ContaAPagar } from '@/lib/financas/contas-a-pagar'
import { ERRO_ALCANCE, ERRO_AVULSA_SO_CONTA, ERRO_CAMPOS_VALOR, ERRO_ID_DA_CONTA, ERRO_MESMO_VALOR, ERRO_VALOR_EM_REAIS, pedidoDeValorGuardado, resolverPedidoDeValor, validarFormaDoPedidoDeValor } from './conta-valor-pedidos'

const ID = '44444444-4444-4444-8444-444444444444'
const luz: ContaAPagar = { id: ID, nome: 'ENERGIA ELÉTRICA', grupo: 'Moradia', sub: null, recorrencia: 'mensal', dia: 7, mes: null, dataAvulsa: null, valorEstimado: 280, inicio: '2026-12', fim: null, noCartao: false, transacaoOrigemId: null }
const HOJE = '2026-12-28'

describe('validarFormaDoPedidoDeValor', () => {
  it('lê a conta e o mês do id da leitura, o valor e o alcance', () => {
    expect(validarFormaDoPedidoDeValor({ id: `conta:${ID.toUpperCase()}:2027-01`, valor: 236.55, alcance: 'mes' })).toEqual({ ok: true, valor: { contaId: ID, competencia: '2027-01', alcance: 'mes', valor: 236.55 } })
  })
  it('recusa campo a mais, id ruim, valor em texto ou com centavos demais e alcance faltando', () => {
    const ok = { id: `conta:${ID}:2027-01`, valor: 236.55, alcance: 'mes' }
    expect(validarFormaDoPedidoDeValor({ ...ok, vencimento: '2027-01-10' })).toEqual({ ok: false, erro: ERRO_CAMPOS_VALOR })
    expect(validarFormaDoPedidoDeValor({ ...ok, id: `conta:${ID}:2027-13` })).toEqual({ ok: false, erro: ERRO_ID_DA_CONTA })
    expect(validarFormaDoPedidoDeValor({ ...ok, id: 'Luz' })).toEqual({ ok: false, erro: ERRO_ID_DA_CONTA })
    expect(validarFormaDoPedidoDeValor({ ...ok, valor: '236,55' })).toEqual({ ok: false, erro: ERRO_VALOR_EM_REAIS })
    expect(validarFormaDoPedidoDeValor({ ...ok, valor: 236.555 })).toEqual({ ok: false, erro: ERRO_VALOR_EM_REAIS })
    expect(validarFormaDoPedidoDeValor({ ...ok, valor: 0 }).ok).toBe(false)
    expect(validarFormaDoPedidoDeValor({ id: ok.id, valor: ok.valor })).toEqual({ ok: false, erro: ERRO_ALCANCE })
    expect(validarFormaDoPedidoDeValor(null).ok).toBe(false)
  })
})

describe('resolverPedidoDeValor', () => {
  const forma = (o: Partial<{ competencia: string; alcance: 'mes' | 'conta'; valor: number }> = {}) => ({ contaId: ID, competencia: '2027-01', alcance: 'mes' as const, valor: 236.55, ...o })

  it('mês: o valor anterior é o do mês (ajustado ou estimado)', () => {
    expect(resolverPedidoDeValor(forma(), luz, { paga: false, hoje: HOJE })).toEqual({ ok: true, valor: { contaId: ID, competencia: '2027-01', alcance: 'mes', valor: 236.55, valorAnterior: 280, nome: 'ENERGIA ELÉTRICA' } })
    const ajustada = { ...luz, valoresDoMes: { '2027-01': 240 } }
    expect(resolverPedidoDeValor(forma(), ajustada, { paga: false, hoje: HOJE })).toMatchObject({ ok: true, valor: { valorAnterior: 240 } })
  })
  it('conta: o valor anterior é o estimado e o mês não é guardado', () => {
    expect(resolverPedidoDeValor(forma({ alcance: 'conta', valor: 250 }), luz, { paga: true, hoje: HOJE })).toEqual({ ok: true, valor: { contaId: ID, competencia: null, alcance: 'conta', valor: 250, valorAnterior: 280, nome: 'ENERGIA ELÉTRICA' } })
  })
  it('recusa o mesmo valor, avulsa no alcance mes, mês pago, mês sem a conta e longe demais', () => {
    expect(resolverPedidoDeValor(forma({ valor: 280 }), luz, { paga: false, hoje: HOJE })).toEqual({ ok: false, erro: ERRO_MESMO_VALOR })
    expect(resolverPedidoDeValor(forma({ alcance: 'conta', valor: 280 }), luz, { paga: false, hoje: HOJE })).toEqual({ ok: false, erro: ERRO_MESMO_VALOR })
    expect(resolverPedidoDeValor(forma(), { ...luz, recorrencia: 'avulsa', dia: null, dataAvulsa: '2027-01-10' }, { paga: false, hoje: HOJE })).toEqual({ ok: false, erro: ERRO_AVULSA_SO_CONTA })
    expect(resolverPedidoDeValor(forma(), luz, { paga: true, hoje: HOJE }).ok).toBe(false)
    expect(resolverPedidoDeValor(forma({ competencia: '2026-11' }), luz, { paga: false, hoje: HOJE }).ok).toBe(false)
    expect(resolverPedidoDeValor(forma({ competencia: '2028-02' }), luz, { paga: false, hoje: HOJE }).ok).toBe(false)
  })
})

describe('pedidoDeValorGuardado', () => {
  const guardado = { contaId: ID, competencia: '2027-01', alcance: 'mes', valor: 236.55, valorAnterior: 280, titulo: 'ENERGIA ELÉTRICA' }
  it('aceita o que o banco guardou certo', () => {
    expect(pedidoDeValorGuardado(guardado)).toEqual({ ok: true, valor: { contaId: ID, competencia: '2027-01', alcance: 'mes', valor: 236.55, valorAnterior: 280, nome: 'ENERGIA ELÉTRICA' } })
    expect(pedidoDeValorGuardado({ ...guardado, alcance: 'conta', competencia: null }).ok).toBe(true)
  })
  it('recusa o que não fecha', () => {
    for (const ruim of [{ contaId: null }, { alcance: 'tudo' }, { competencia: null }, { alcance: 'conta' }, { valor: null }, { valorAnterior: null }, { titulo: null }]) {
      expect(pedidoDeValorGuardado({ ...guardado, ...ruim }).ok).toBe(false)
    }
  })
})
