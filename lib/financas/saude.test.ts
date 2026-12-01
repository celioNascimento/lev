import { describe, expect, it } from 'vitest'
import { resumoDoMes } from './resumo-mes'
import { avaliarSaude, gastosPorSub, mediaGastoMensal, mediaPorGrupo, mediaPorSub, sugerirTeto } from './saude'
import type { TransacaoBruta } from './tipos'

let n = 0
const t = (o: Partial<TransacaoBruta>): TransacaoBruta => ({
  id: `t${++n}`,
  descricao: 'Compra Celesc',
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

describe('mediaPorSub e gastosPorSub', () => {
  // Energia vem da categoria do banco (Electricity); Internet também. Mercado não tem subcategoria.
  const luz = (mes: string, valor: number) => t({ data: `${mes}-10T15:00:00.000Z`, valor: -valor, categoria: 'Electricity' })
  const lista = [
    t({ data: '2026-09-01T15:00:00.000Z', valor: -1, categoria: 'Groceries' }),
    luz('2026-09', 200),
    luz('2026-10', 300),
    t({ data: '2026-10-12T15:00:00.000Z', valor: -80, categoria: 'Internet' }), // só em 1 dos meses
    t({ data: '2026-11-05T15:00:00.000Z', valor: -400, categoria: 'Groceries' }), // sem subcategoria: fica de fora
    luz('2026-11', 250),
    luz('2026-12', 9999), // mês atual não entra
  ]
  const grupoLuz = resumoDoMes(lista, '2026-11').porGrupo.find((g) => g.total === 250)?.grupo as string

  it('gastosPorSub soma o mês e ignora compras sem subcategoria', () => {
    expect(gastosPorSub(lista, '2026-11')).toEqual([{ grupo: grupoLuz, sub: 'Energia', total: 250 }])
  })
  it('estorno abate da subcategoria', () => {
    const estorno = t({ data: '2026-11-20T15:00:00.000Z', valor: -50, contaTipo: 'CREDIT', categoria: 'Electricity' })
    expect(gastosPorSub([...lista, estorno], '2026-11')[0].total).toBe(200)
  })
  it('média por subcategoria nos meses completos, dividindo pelos meses com gasto', () => {
    const m = mediaPorSub(lista, '2026-12')
    expect(m[grupoLuz].Energia).toEqual({ media: 250, mesesUsados: 3 })
    expect(m[grupoLuz].Internet).toEqual({ media: 26.67, mesesUsados: 3 })
    expect(Object.keys(m[grupoLuz])).not.toContain('Sem subcategoria')
  })
  it('a subcategoria do banco não vale fora do grupo; a regra da pessoa muda a subcategoria', () => {
    const regras = [{ grupo: grupoLuz, sub: 'Luz da casa', contem: 'celesc' }]
    expect(mediaPorSub(lista, '2026-12', regras)[grupoLuz]['Luz da casa']).toBeDefined()
  })
  it('compras de tag "fora da média" não entram na média da subcategoria', () => {
    const com = [...lista, t({ data: '2026-10-20T15:00:00.000Z', valor: -1000, categoria: 'Electricity', foraDaMedia: true })]
    expect(mediaPorSub(com, '2026-12')[grupoLuz].Energia.media).toBe(250)
    expect(gastosPorSub(com, '2026-10').find((g) => g.sub === 'Energia')?.total).toBe(1300) // no mês continua valendo
  })
  it('sem transações ou sem meses completos, devolve vazio', () => {
    expect(mediaPorSub([], '2026-12')).toEqual({})
    expect(mediaPorSub([luz('2026-12', 100)], '2026-12')).toEqual({})
  })
})

describe('avaliarSaude com teto por subcategoria', () => {
  const base = { renda: 8000, gastoDoMes: 1000, gastosPorGrupo: [{ grupo: 'Casa e contas', total: 600 }], diaDoMes: 10, diasNoMes: 30, orcamentos: { 'Casa e contas': 1000 }, investido: 0, mediaMensal: null, fatura: null, parcelasFuturas: 0 }
  it('só mostra a subcategoria onde há teto, com gasto e estado próprios', () => {
    const s = avaliarSaude({ ...base, orcamentosSub: { 'Casa e contas': { Energia: 200 } }, gastosPorSub: [{ grupo: 'Casa e contas', sub: 'Energia', total: 210 }, { grupo: 'Casa e contas', sub: 'Água', total: 80 }] })
    expect(s.orcamentos).toHaveLength(2)
    expect(s.orcamentos[0]).toMatchObject({ grupo: 'Casa e contas', sub: 'Energia', teto: 200, gasto: 210, pct: 105, estado: 'estourou' })
    expect(s.orcamentos[1]).toEqual({ grupo: 'Casa e contas', teto: 1000, gasto: 600, pct: 60, estado: 'ok' })
  })
  it('sem tetos de subcategoria, nada muda nas linhas das categorias', () => {
    const s = avaliarSaude(base)
    expect(s.orcamentos).toEqual([{ grupo: 'Casa e contas', teto: 1000, gasto: 600, pct: 60, estado: 'ok' }])
  })
})
