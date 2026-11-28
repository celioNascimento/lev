import { describe, expect, it } from 'vitest'
import { limiteFuturo, mesesDaMedia, montarPrevisao, parcelasDoMes, semSufixoParcela } from './previsao'
import type { TransacaoBruta } from './tipos'

let n = 0
const tx = (o: Partial<TransacaoBruta>): TransacaoBruta => ({
  id: `t${n++}`, descricao: 'X', valor: -10, tipo: 'DEBIT',
  data: '2026-11-05T15:00:00Z', categoria: 'Groceries', contaTipo: 'BANK', ...o,
})
// Cartão: compra vem positiva.
const compra = (o: Partial<TransacaoBruta>) => tx({ contaTipo: 'CREDIT', tipo: 'DEBIT', valor: 100, ...o })

const HOJE = '2026-11'

describe('semSufixoParcela', () => {
  it('tira o "3/5" do fim', () => {
    expect(semSufixoParcela('LOJA XPTO 3/5')).toBe('LOJA XPTO')
    expect(semSufixoParcela('LOJA XPTO')).toBe('LOJA XPTO')
  })
})

describe('limiteFuturo', () => {
  it('é 12 meses à frente', () => expect(limiteFuturo('2026-11')).toBe('2027-11'))
})

describe('parcelasDoMes', () => {
  it('projeta só as parcelas que faltam, a partir da mais recente de cada compra', () => {
    const ts = [
      compra({ descricao: 'GELADEIRA 2/4', valor: 200, data: '2026-10-10T15:00:00Z' }),
      compra({ descricao: 'GELADEIRA 3/4', valor: 200, data: '2026-11-10T15:00:00Z' }),
    ]
    expect(parcelasDoMes(ts, '2026-12', HOJE).map((p) => [p.descricao, p.atual, p.valor])).toEqual([['GELADEIRA', 4, 200]])
    expect(parcelasDoMes(ts, '2027-01', HOJE)).toEqual([]) // acabou na 4/4
  })
  it('usa a parcela informada pelo banco quando a descrição não tem "2/5"', () => {
    const ts = [compra({ descricao: 'TENIS', valor: 90, parcela: { atual: 1, total: 3 } })]
    expect(parcelasDoMes(ts, '2026-12', HOJE).map((p) => p.atual)).toEqual([2])
    expect(parcelasDoMes(ts, '2027-01', HOJE).map((p) => p.atual)).toEqual([3])
  })
  it('compras diferentes com o mesmo nome e valores diferentes não se misturam', () => {
    const ts = [compra({ descricao: 'LOJA 1/3', valor: 100 }), compra({ descricao: 'LOJA 1/3', valor: 250 })]
    expect(parcelasDoMes(ts, '2026-12', HOJE)).toHaveLength(2)
  })
  it('não projeta o mês atual nem os passados, nem estornos', () => {
    const ts = [compra({ descricao: 'LOJA 1/3', valor: 100 }), compra({ descricao: 'LOJA 2/3', valor: -100 })]
    expect(parcelasDoMes(ts, '2026-11', HOJE)).toEqual([])
    expect(parcelasDoMes(ts, '2026-10', HOJE)).toEqual([])
  })
})

describe('mesesDaMedia', () => {
  it('ignora o mês atual e o primeiro mês com dados (pode ser parcial)', () => {
    const ts = [
      tx({ data: '2026-08-29T15:00:00Z' }), tx({ data: '2026-09-10T15:00:00Z' }),
      tx({ data: '2026-10-10T15:00:00Z' }), tx({ data: '2026-11-03T15:00:00Z' }),
    ]
    expect(mesesDaMedia(ts, HOJE)).toEqual(['2026-09', '2026-10'])
  })
  it('sem mês fechado, não há base', () => {
    expect(mesesDaMedia([tx({ data: '2026-11-03T15:00:00Z' })], HOJE)).toEqual([])
  })
})

describe('montarPrevisao', () => {
  const base = [
    tx({ data: '2026-08-29T15:00:00Z', valor: -5 }),
    tx({ data: '2026-09-10T15:00:00Z', valor: -300 }), tx({ data: '2026-10-10T15:00:00Z', valor: -500 }),
    // parcela que já está dentro dos meses passados: fica de fora da média
    compra({ descricao: 'SOFA 1/3', valor: 400, data: '2026-10-12T15:00:00Z', categoria: 'Shopping' }),
    compra({ descricao: 'SOFA 2/3', valor: 400, data: '2026-11-12T15:00:00Z', categoria: 'Shopping' }),
  ]
  it('soma parcelas lançadas e a média do que não é parcela, sem contar em dobro', () => {
    const p = montarPrevisao(base, '2026-12', HOJE, [], 5000)
    expect(p.mesesNaMedia).toEqual(['2026-09', '2026-10'])
    expect(p.totalParcelas).toBe(400)
    expect(p.totalMedia).toBe(400) // (300 + 500) / 2, sem os 400 do sofá
    expect(p.gastoPrevisto).toBe(800)
    expect(p.sobraPrevista).toBe(4200)
    expect(p.porGrupo.find((g) => g.grupo === 'Mercado')).toMatchObject({ media: 400, parcelas: 0, total: 400 })
  })
  it('sem renda cadastrada, não calcula a sobra', () => {
    expect(montarPrevisao(base, '2026-12', HOJE).sobraPrevista).toBeNull()
  })
  it('sem meses fechados, mostra só as parcelas', () => {
    const p = montarPrevisao([compra({ descricao: 'TV 1/4', valor: 150 })], '2026-12', HOJE, [], 1000)
    expect(p.mesesNaMedia).toEqual([])
    expect(p.totalMedia).toBe(0)
    expect(p.gastoPrevisto).toBe(150)
  })
})
