import { describe, expect, it } from 'vitest'
import type { TransacaoBruta } from '@/lib/financas/tipos'
import { custoDoAno, custoDoMes, custoPorTipoNoAno, desdeACompra, gastosDoVeiculo, paraCompletar } from './custo'
import type { TipoGasto } from './gastos'

let n = 0
const marca = (tipo: TipoGasto, extra: Partial<{ foraDaMedia: boolean; veiculoId: string }> = {}) => ({ veiculoId: 'v1', tipo, foraDaMedia: false, gastoId: `g${++n}`, ...extra })
const t = (o: Partial<TransacaoBruta>): TransacaoBruta => ({ id: `t${++n}`, descricao: 'Compra', valor: -100, tipo: 'DEBIT', data: '2026-11-10T15:00:00.000Z', categoria: 'Groceries', contaTipo: 'BANK', ...o })

describe('gastosDoVeiculo', () => {
  it('soma só as compras marcadas neste veículo, por mês', () => {
    const g = gastosDoVeiculo([
      t({ valor: -200, veiculo: marca('combustivel') }),
      t({ valor: -50.1, data: '2026-10-05T12:00:00.000Z', veiculo: marca('manutencao') }),
      t({ valor: -999, veiculo: marca('seguro', { veiculoId: 'v2' }) }),
      t({ valor: -30 }),
    ], 'v1')
    expect(g.total).toBe(250.1)
    expect(g.porMes).toEqual([{ mes: '2026-10', valor: 50.1 }, { mes: '2026-11', valor: 200 }])
    expect(g.compras.map((c) => c.valor)).toEqual([200, 50.1])
  })
  it('estorno diminui o custo e tipo desconhecido vira "outros"', () => {
    const g = gastosDoVeiculo([t({ contaTipo: 'CREDIT', valor: 100, veiculo: marca('ipva') }), t({ contaTipo: 'CREDIT', valor: -40, veiculo: { ...marca('ipva'), tipo: 'estranho' as TipoGasto } })], 'v1')
    expect(g.total).toBe(60)
  })
})

describe('custo no mês, no ano e por tipo', () => {
  const compras = gastosDoVeiculo([
    t({ valor: -200, veiculo: marca('combustivel') }),
    t({ valor: -300, data: '2026-03-02T12:00:00.000Z', veiculo: marca('seguro') }),
    t({ valor: -70, data: '2025-12-30T12:00:00.000Z', veiculo: marca('lavagem') }),
  ], 'v1').compras
  it('mês e ano', () => {
    expect(custoDoMes(compras, '2026-11')).toBe(200)
    expect(custoDoAno(compras, '2026')).toBe(500)
  })
  it('por tipo no ano, do maior para o menor, sem os zerados', () => {
    expect(custoPorTipoNoAno(compras, '2026')).toEqual([{ tipo: 'seguro', valor: 300 }, { tipo: 'combustivel', valor: 200 }])
  })
})

describe('desdeACompra', () => {
  const compras = gastosDoVeiculo([t({ valor: -200, data: '2026-11-10T12:00:00.000Z', veiculo: marca('combustivel') }), t({ valor: -100, data: '2023-01-10T12:00:00.000Z', veiculo: marca('manutencao') })], 'v1').compras
  it('não mistura o valor de compra com os gastos, e só conta gastos depois da compra', () => {
    expect(desdeACompra(compras, 40000, '2024-01-01')).toEqual({ gastos: 200, valorCompra: 40000, total: 40200 })
  })
  it('sem valor de compra, não há total', () => {
    expect(desdeACompra(compras, null, null)).toEqual({ gastos: 300, valorCompra: null, total: null })
  })
})

describe('paraCompletar', () => {
  it('combustível sem abastecimento ligado', () => {
    const compras = gastosDoVeiculo([t({ valor: -200, veiculo: marca('combustivel') }), t({ valor: -90, veiculo: marca('combustivel') }), t({ valor: -50, veiculo: marca('lavagem') })], 'v1').compras
    const ligado = compras.find((c) => c.valor === 90)!.gastoId
    expect(paraCompletar(compras, new Set([ligado])).map((c) => c.valor)).toEqual([200])
  })
})
