import { describe, expect, it } from 'vitest'
import { limiteFuturo, mesesDaMedia, montarPrevisao, parcelasDoMes, semSufixoParcela } from './previsao'
import type { ProjetoPlanejado } from './previsao-projetos'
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

// Com as datas do cartão, o mês de uma compra no cartão é o da fatura (vencimento), como nas abas Mês e Cartão.
describe('montarPrevisao pelo mês da fatura', () => {
  const caixa = { fechamento: 30, vencimento: 7 }

  it('parcelas caem na fatura certa: a compra de 15/11 está na fatura de dezembro, a próxima parcela vem em janeiro', () => {
    const ts = [compra({ descricao: 'GELADEIRA 2/4', valor: 200, data: '2026-11-15T15:00:00Z' })]
    expect(parcelasDoMes(ts, '2026-12', '2026-11', [], caixa)).toEqual([])
    expect(parcelasDoMes(ts, '2027-01', '2026-11', [], caixa).map((p) => p.atual)).toEqual([3])
    expect(parcelasDoMes(ts, '2027-02', '2026-11', [], caixa).map((p) => p.atual)).toEqual([4])
    // sem as datas do cartão, vale o mês da compra (comportamento antigo)
    expect(parcelasDoMes(ts, '2026-12', '2026-11').map((p) => p.atual)).toEqual([3])
  })

  it('compras já feitas depois do fechamento entram na fatura de janeiro e descontam a média', () => {
    const ts = [
      tx({ data: '2026-08-29T15:00:00Z', valor: -5 }),
      compra({ data: '2026-09-10T15:00:00Z', valor: 300, categoria: 'Groceries' }),
      compra({ data: '2026-10-10T15:00:00Z', valor: 500, categoria: 'Groceries' }),
      // 01/12 está depois do fechamento de 30/11: pertence à fatura de janeiro
      compra({ data: '2026-12-01T15:00:00Z', valor: 150, categoria: 'Groceries' }),
      // 29/11 ainda é a fatura de dezembro
      compra({ data: '2026-11-29T15:00:00Z', valor: 999, categoria: 'Groceries' }),
    ]
    const p = montarPrevisao(ts, '2027-01', '2026-12', [], null, caixa)
    expect(p.totalReais).toBe(150)
    expect(p.porGrupo.find((g) => g.grupo === 'Mercado')).toMatchObject({ reais: 150 })
    // média (mês a mês pela fatura) menos o que já foi comprado, nunca negativa
    expect(p.totalMedia).toBeGreaterThanOrEqual(0)
    expect(p.gastoPrevisto).toBe(p.totalParcelas + p.totalReais + p.totalMedia)
    // a compra de 29/11 não vaza para a fatura de janeiro
    expect(montarPrevisao(ts, '2027-01', '2026-12', [], null, caixa).totalReais).toBe(150)
  })

  it('a média não fica negativa quando o que já foi comprado passa dela', () => {
    const ts = [
      tx({ data: '2026-08-29T15:00:00Z', valor: -5 }),
      compra({ data: '2026-09-10T15:00:00Z', valor: 100, categoria: 'Groceries' }),
      compra({ data: '2026-10-10T15:00:00Z', valor: 100, categoria: 'Groceries' }),
      compra({ data: '2026-12-02T15:00:00Z', valor: 900, categoria: 'Groceries' }),
    ]
    const p = montarPrevisao(ts, '2027-01', '2026-12', [], null, caixa)
    expect(p.porGrupo.find((g) => g.grupo === 'Mercado')).toMatchObject({ reais: 900, media: 0, total: 900 })
  })

  it('sem as datas do cartão, não há compras já feitas (não dá para saber a fatura)', () => {
    const ts = [compra({ data: '2026-12-01T15:00:00Z', valor: 150 })]
    expect(montarPrevisao(ts, '2027-01', '2026-12').totalReais).toBe(0)
  })
})

describe('montarPrevisao: o que sai da conta e o que vai para a fatura', () => {
  const caixa = { fechamento: 30, vencimento: 7 }
  const base = (o: Partial<TransacaoBruta>): TransacaoBruta => ({ id: Math.random().toString(), descricao: 'X', valor: -100, tipo: 'DEBIT', data: '2026-09-10T15:00:00Z', categoria: 'Groceries', contaTipo: 'BANK', ...o })
  const cartao = (o: Partial<TransacaoBruta>) => base({ contaTipo: 'CREDIT', valor: 50, ...o })
  // Agosto só existe para o primeiro mês com dados não valer (pode ser parcial).
  const dados = [
    base({ data: '2026-08-10T15:00:00Z' }),
    base({ valor: -200, data: '2026-09-10T15:00:00Z' }),
    base({ valor: -400, data: '2026-10-10T15:00:00Z' }),
    cartao({ valor: 90, data: '2026-08-12T15:00:00Z', categoria: 'Eating out' }),
    cartao({ valor: 300, data: '2026-09-12T15:00:00Z', categoria: 'Eating out' }),
    cartao({ valor: 600, data: '2026-10-12T15:00:00Z', categoria: 'Eating out' }),
  ]

  it('separa a média da conta (Mercado) da média do cartão (Comer fora)', () => {
    const p = montarPrevisao(dados, '2026-12', '2026-11', [], 5000, caixa)
    expect(p.saiDaConta).toBe(300)
    const rest = p.porGrupo.find((g) => g.grupo === 'Comer fora')
    const merc = p.porGrupo.find((g) => g.grupo === 'Mercado')
    expect(merc).toMatchObject({ mediaConta: 300, mediaCartao: 0 })
    expect(rest).toMatchObject({ mediaConta: 0 })
    expect(rest!.mediaCartao).toBeGreaterThan(0)
  })

  it('fatura = parcelas + compras já feitas + média do cartão, e conta + fatura = gasto previsto', () => {
    const feita = cartao({ valor: 80, data: '2026-11-05T15:00:00Z', categoria: 'Eating out' })
    const p = montarPrevisao([...dados, feita], '2026-12', '2026-11', [], 5000, caixa)
    expect(p.totalReais).toBe(80)
    expect(p.fatura).toBe(Math.round((p.totalParcelas + p.totalReais + (p.totalMedia - p.saiDaConta)) * 100) / 100)
    expect(p.saiDaConta + p.fatura).toBeCloseTo(p.gastoPrevisto, 2)
    expect(p.sobraPrevista).toBeCloseTo(5000 - p.saiDaConta - p.fatura, 2)
  })

  it('compra já feita no cartão desconta só a média do cartão, não a da conta', () => {
    const grande = cartao({ valor: 5000, data: '2026-11-05T15:00:00Z', categoria: 'Groceries' })
    const p = montarPrevisao([...dados, grande], '2026-12', '2026-11', [], null, caixa)
    const merc = p.porGrupo.find((g) => g.grupo === 'Mercado')!
    expect(merc.mediaCartao).toBe(0)
    expect(merc.mediaConta).toBe(300)
    expect(merc.reais).toBe(5000)
  })
})

describe('montarPrevisao: projetos', () => {
  const caixa = { fechamento: 30, vencimento: 7 }
  const marca = (itemId: string | null) => ({ projetoId: 'p1', itemId })
  // Agosto só existe para o primeiro mês com dados não valer (pode ser parcial).
  const dados = [
    tx({ data: '2026-08-29T15:00:00Z', valor: -5 }),
    tx({ data: '2026-09-10T15:00:00Z', valor: -300 }),
    tx({ data: '2026-10-10T15:00:00Z', valor: -500 }),
  ]
  const obra: ProjetoPlanejado[] = [
    {
      id: 'p1',
      nome: 'Reforma',
      itens: [
        { id: 'pintura', previsto: { '2026-12': 2000 } },
        { id: 'piso', previsto: { '2026-12': 1000 } },
      ],
    },
  ]

  it('sem projetos, nada muda', () => {
    const p = montarPrevisao(dados, '2026-12', HOJE, [], 5000, caixa)
    expect(p.totalProjetos).toBe(0)
    expect(p.projetos).toEqual([])
    expect(p.gastoPrevisto).toBe(400)
  })

  it('o que falta dos projetos soma ao gasto previsto e tira da sobra', () => {
    const p = montarPrevisao(dados, '2026-12', HOJE, [], 5000, caixa, obra)
    expect(p.totalProjetos).toBe(3000)
    expect(p.projetos).toEqual([{ projetoId: 'p1', nome: 'Reforma', previsto: 3000, jaGasto: 0, falta: 3000 }])
    expect(p.gastoPrevisto).toBe(3400) // média 400 + projetos 3.000
    expect(p.sobraPrevista).toBe(1600)
  })

  it('compra marcada para a fatura do mês desconta do item (por item, nunca negativo)', () => {
    // 05/11 está antes do fechamento de 30/11: é da fatura de dezembro
    const pintura = compra({ descricao: 'TINTA', valor: 2500, data: '2026-11-05T15:00:00Z', projeto: marca('pintura'), foraDaMedia: true })
    const p = montarPrevisao([...dados, pintura], '2026-12', HOJE, [], null, caixa, obra)
    expect(p.totalReais).toBe(2500) // continua na fatura: o dinheiro sai uma vez só
    expect(p.projetos[0]).toMatchObject({ previsto: 3000, jaGasto: 2500, falta: 1000 })
    expect(p.totalProjetos).toBe(1000)
  })

  it('compra marcada sem item sai da média, mas não desconta nenhum previsto', () => {
    const avulsa = compra({ descricao: 'FRETE', valor: 300, data: '2026-11-05T15:00:00Z', projeto: marca(null), foraDaMedia: true })
    expect(montarPrevisao([...dados, avulsa], '2026-12', HOJE, [], null, caixa, obra).totalProjetos).toBe(3000)
  })

  it('parcela futura de compra marcada conta como gasto do item (não conta em dobro com o previsto)', () => {
    // piso em 4 parcelas de 500; a 2/4 caiu em outubro, então a 4/4 chega em dezembro
    const parcela = compra({ descricao: 'PISO 2/4', valor: 500, data: '2026-10-12T15:00:00Z', projeto: marca('piso'), foraDaMedia: true })
    const sem = montarPrevisao([...dados, { ...parcela, projeto: undefined, foraDaMedia: undefined }], '2026-12', HOJE, [], null, undefined, obra)
    const com = montarPrevisao([...dados, parcela], '2026-12', HOJE, [], null, undefined, obra)
    expect(sem.totalParcelas).toBe(500)
    expect(sem.totalProjetos).toBe(3000)
    expect(com.totalParcelas).toBe(500) // a parcela continua na fatura
    expect(com.totalProjetos).toBe(2500) // e abate do piso (1.000 previstos - 500 da parcela)
  })

  it('compra marcada fica fora da média', () => {
    const cartao = [
      tx({ data: '2026-08-29T15:00:00Z', valor: -5 }),
      compra({ data: '2026-09-10T15:00:00Z', valor: 300, categoria: 'Groceries' }),
      compra({ data: '2026-10-10T15:00:00Z', valor: 300, categoria: 'Groceries' }),
    ]
    const grande = (extra: Partial<TransacaoBruta>) => compra({ valor: 3000, data: '2026-10-20T15:00:00Z', categoria: 'Groceries', ...extra })
    const media = (ts: TransacaoBruta[]) => montarPrevisao(ts, '2026-12', HOJE).porGrupo.find((g) => g.grupo === 'Mercado')!.media
    expect(media([...cartao, grande({})])).toBe(1800) // (300 + 3.300) / 2
    expect(media([...cartao, grande({ projeto: marca('piso'), foraDaMedia: true })])).toBe(300)
  })

  it('compra marcada já feita para a fatura fica no total, mas não desconta a média do cartão', () => {
    const cartao = [
      tx({ data: '2026-08-29T15:00:00Z', valor: -5 }),
      compra({ data: '2026-08-12T15:00:00Z', valor: 300, categoria: 'Groceries' }), // fatura de setembro
      compra({ data: '2026-09-10T15:00:00Z', valor: 300, categoria: 'Groceries' }), // fatura de outubro
    ]
    const feita = (extra: Partial<TransacaoBruta>) => compra({ valor: 100, data: '2026-11-05T15:00:00Z', categoria: 'Groceries', ...extra }) // fatura de dezembro
    const mercado = (ts: TransacaoBruta[]) => montarPrevisao(ts, '2026-12', HOJE, [], null, caixa).porGrupo.find((g) => g.grupo === 'Mercado')!
    expect(mercado([...cartao, feita({})])).toMatchObject({ reais: 100, media: 200 })
    expect(mercado([...cartao, feita({ projeto: marca('piso'), foraDaMedia: true })])).toMatchObject({ reais: 100, media: 300 })
  })
})
