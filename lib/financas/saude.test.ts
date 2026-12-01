import { describe, expect, it } from 'vitest'
import { resumoDoMes } from './resumo-mes'
import { mediaGastoMensal, mediaPorGrupo, sugerirTeto } from './saude'
import type { TransacaoBruta } from './tipos'

let n = 0
const t = (o: Partial<TransacaoBruta>): TransacaoBruta => ({
  id: `t${++n}`,
  descricao: 'Compra',
  valor: -10,
  tipo: 'DEBIT',
  data: '2026-11-10T15:00:00.000Z',
  categoria: 'Groceries',
  contaTipo: 'BANK',
  ...o,
})

describe('mediaPorGrupo', () => {
  const mercado = (mes: string, valor: number) => t({ data: `${mes}-10T15:00:00.000Z`, valor: -valor, categoria: 'Groceries' })
  const lista = [
    t({ data: '2026-09-01T15:00:00.000Z', valor: -1, categoria: 'Groceries' }), // dados começam no dia 1: setembro conta
    mercado('2026-09', 300),
    mercado('2026-10', 400),
    mercado('2026-11', 500),
    t({ data: '2026-10-15T15:00:00.000Z', valor: -90, categoria: 'Restaurants' }), // só em 1 dos 3 meses
    mercado('2026-12', 9999), // mês atual não entra
  ]
  const grupoMercado = resumoDoMes(lista, '2026-11').porGrupo.find((g) => g.total === 500)?.grupo as string
  const grupoFora = resumoDoMes(lista, '2026-10').porGrupo.find((g) => g.total === 90)?.grupo as string

  it('tira a média de cada categoria nos meses completos anteriores ao atual', () => {
    const m = mediaPorGrupo(lista, '2026-12')
    expect(m[grupoMercado]).toEqual({ media: 400.33, mesesUsados: 3 })
  })
  it('categoria que não aparece em todos os meses fica com média menor', () => {
    expect(mediaPorGrupo(lista, '2026-12')[grupoFora]).toEqual({ media: 30, mesesUsados: 3 })
  })
  it('sem transações ou sem meses completos, devolve vazio', () => {
    expect(mediaPorGrupo([], '2026-12')).toEqual({})
    expect(mediaPorGrupo([mercado('2026-12', 100)], '2026-12')).toEqual({})
  })
  it('ignora o primeiro mês quando a leitura começou no meio dele', () => {
    const meio = [t({ data: '2026-10-20T15:00:00.000Z', valor: -50 }), mercado('2026-11', 200)]
    expect(mediaPorGrupo(meio, '2026-12')[grupoMercado]).toEqual({ media: 200, mesesUsados: 1 })
  })
})

describe('compras fora da média', () => {
  const m = (mes: string, valor: number, o: Partial<TransacaoBruta> = {}) => t({ data: `${mes}-10T15:00:00.000Z`, valor: -valor, ...o })
  const lista = [
    t({ data: '2026-09-01T15:00:00.000Z', valor: -1 }),
    m('2026-09', 300),
    m('2026-10', 300),
    m('2026-11', 300),
    m('2026-11', 1500, { foraDaMedia: true }), // viagem
  ]
  const grupo = resumoDoMes(lista, '2026-11').porGrupo[0].grupo
  it('o gasto da tag continua no mês, mas não entra na média por categoria', () => {
    expect(resumoDoMes(lista, '2026-11').gastou).toBe(1800)
    expect(mediaPorGrupo(lista, '2026-12')[grupo].media).toBe(300.33)
  })
  it('nem na média mensal da reserva', () => {
    expect(mediaGastoMensal(lista, '2026-12')?.media).toBe(300.33)
  })
})

describe('sugerirTeto', () => {
  it('arredonda para cima, de 10 em 10', () => {
    expect([912.34, 920, 5].map(sugerirTeto)).toEqual([920, 920, 10])
  })
})
