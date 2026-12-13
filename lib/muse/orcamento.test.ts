import { describe, expect, it } from 'vitest'
import type { Previsao } from '@/lib/financas/previsao'
import type { RegraUsuario, TransacaoBruta } from '@/lib/financas/tipos'
import { semPresenteOculto } from './exclusoes'
import { CAMPOS_DO_MUSE } from './lista-branca'
import { acharCategoria, categoriaPedida, folhasDoMes, gastosPorCategoriaParaOMuse, impactoParaOMuse, mesesPedidos, orcamentosParaOMuse, previsaoParaOMuse, valorPedido } from './orcamento'

let n = 0
const t = (o: Partial<TransacaoBruta>): TransacaoBruta => ({ id: `t${++n}`, descricao: 'Compra', valor: -10, tipo: 'DEBIT', data: '2026-12-05T15:00:00.000Z', categoria: 'Groceries', contaTipo: 'BANK', ...o })
const SUB_PADARIA: RegraUsuario = { grupo: 'Mercado', sub: 'Padaria', contem: 'padaria' }

describe('parâmetros', () => {
  it('meses: padrão 3, de 1 a 12, o resto é recusado', () => {
    expect(mesesPedidos(null)).toBe(3)
    expect(mesesPedidos('')).toBe(3)
    expect(mesesPedidos('1')).toBe(1)
    expect(mesesPedidos('12')).toBe(12)
    for (const r of ['0', '13', '-1', '2.5', 'abc', '007', '1e1']) expect(mesesPedidos(r)).toBeNull()
  })
  it('valor: positivo, com ponto, até 2 casas', () => {
    expect(valorPedido('150')).toBe(150)
    expect(valorPedido('150.5')).toBe(150.5)
    expect(valorPedido('0.01')).toBe(0.01)
    for (const r of [null, '', '0', '0.00', '-5', '1,5', '1.234', '1e3', 'abc', ' 5', '1234567890', 'NaN', 'Infinity']) expect(valorPedido(r)).toBeNull()
  })
  it('categoria: de 1 a 80 caracteres, sem espaços nas pontas', () => {
    expect(categoriaPedida('  Mercado ')).toBe('Mercado')
    expect(categoriaPedida(null)).toBeNull()
    expect(categoriaPedida('   ')).toBeNull()
    expect(categoriaPedida('x'.repeat(81))).toBeNull()
  })
})

describe('gastos por categoria', () => {
  const transacoes = [
    t({ descricao: 'Mercado A', valor: -120 }),
    t({ descricao: 'Padaria Pão', valor: -30.5 }),
    t({ descricao: 'Compra no cartão', valor: 20, tipo: 'DEBIT', contaTipo: 'CREDIT' }),
    t({ descricao: 'Estorno mercado', valor: -20, tipo: 'CREDIT', contaTipo: 'CREDIT' }),
    t({ descricao: 'Cinema', valor: -60, categoria: 'Movies and video' }),
    t({ descricao: 'Mercado de novembro', valor: -999, data: '2026-11-10T15:00:00.000Z' }),
  ]
  const folhas = folhasDoMes(transacoes, '2026-12', [SUB_PADARIA])
  it('uma linha por categoria e subcategoria; a soma das linhas é o gasto da categoria', () => {
    const mercado = folhas.filter((f) => f.grupo === 'Mercado')
    expect(mercado).toEqual([
      { grupo: 'Mercado', sub: null, total: 120 },
      { grupo: 'Mercado', sub: 'Padaria', total: 30.5 },
    ])
  })
  it('só o mês pedido; maior primeiro', () => {
    expect(folhas.every((f) => f.total > 0)).toBe(true)
    expect(folhas.map((f) => f.total)).toEqual([...folhas.map((f) => f.total)].sort((a, b) => b - a))
    expect(JSON.stringify(folhas)).not.toContain('999')
  })
  it('só os campos da lista branca, sem descrição, nota, id nem tag', () => {
    const r = gastosPorCategoriaParaOMuse(folhas)
    for (const i of r) expect(Object.keys(i).sort()).toEqual([...CAMPOS_DO_MUSE['gastos-por-categoria']].sort())
    const texto = JSON.stringify(r)
    for (const segredo of ['Mercado A', 'Padaria Pão', 'Cinema', 'Compra']) expect(texto).not.toContain(segredo)
  })
  it('presente oculto, dos dois lados, nunca entra na conta (nem como "Em processamento")', () => {
    const comOculto = [
      ...transacoes,
      t({ descricao: 'Presente dela', valor: -500, categoria: 'Shopping', reservada: true }),
      t({ descricao: 'Presente dele', valor: -700, categoria: 'Shopping', ocultaAte: '2026-12-25' }),
    ]
    const f = folhasDoMes(semPresenteOculto(comOculto), '2026-12', [SUB_PADARIA])
    expect(f).toEqual(folhas)
    // Defesa extra: mesmo que um lançamento reservado escape do filtro, "Em processamento" não vira categoria.
    const escapou = folhasDoMes([t({ valor: -500, categoria: 'Shopping', reservada: true })], '2026-12')
    expect(escapou).toEqual([])
  })
})

describe('orçamentos', () => {
  const folhas = folhasDoMes(
    [t({ valor: -120 }), t({ descricao: 'Padaria Pão', valor: -30 }), t({ descricao: 'Cinema', valor: -60, categoria: 'Movies and video' })],
    '2026-12',
    [SUB_PADARIA],
  )
  const tetos = { orcamentos: { Mercado: 300, Lazer: 100, Zerado: 0 }, orcamentosSub: { Mercado: { Padaria: 40 } } }
  const r = orcamentosParaOMuse(folhas, tetos)
  it('teto, gasto, percentual e restante por categoria e por subcategoria, mais usado primeiro', () => {
    expect(r).toEqual([
      { grupo: 'Mercado', sub: 'Padaria', teto: 40, gasto: 30, percentualUsado: 75, restante: 10 },
      { grupo: 'Mercado', sub: null, teto: 300, gasto: 150, percentualUsado: 50, restante: 150 },
      { grupo: 'Lazer', sub: null, teto: 100, gasto: 0, percentualUsado: 0, restante: 100 },
    ])
  })
  it('estourou: percentual passa de 100 e o restante fica negativo; teto zero não entra', () => {
    const e = orcamentosParaOMuse(folhas, { orcamentos: { Mercado: 100 }, orcamentosSub: {} })
    expect(e).toEqual([{ grupo: 'Mercado', sub: null, teto: 100, gasto: 150, percentualUsado: 150, restante: -50 }])
    expect(r.some((i) => i.grupo === 'Zerado')).toBe(false)
  })
  it('só campos da lista branca', () => {
    for (const i of r) expect(Object.keys(i).sort()).toEqual([...CAMPOS_DO_MUSE.orcamentos].sort())
  })
})

describe('previsão', () => {
  const p = (o: Partial<Previsao>): Previsao => ({ mes: '2027-01', parcelas: [], totalParcelas: 0, totalReais: 0, totalProjetos: 0, projetos: [], totalMedia: 0, saiDaConta: 0, fatura: 0, gastoPrevisto: 3000, renda: 8000, sobraPrevista: 5000, porGrupo: [{ grupo: 'Segredo', parcelas: 0, reais: 0, media: 1, mediaConta: 1, mediaCartao: 0, total: 1 }], mesesNaMedia: [], ...o })
  it('entra, sai e sobra por mês; sem renda, entra e sobra são nulos', () => {
    expect(previsaoParaOMuse([p({}), p({ mes: '2027-02', renda: null, sobraPrevista: null })])).toEqual([
      { mes: '2027-01', entra: 8000, sai: 3000, sobra: 5000 },
      { mes: '2027-02', entra: null, sai: 3000, sobra: null },
    ])
  })
  it('não leva parcelas, projetos nem a lista por categoria', () => {
    const texto = JSON.stringify(previsaoParaOMuse([p({})]))
    expect(texto).not.toContain('Segredo')
    expect(Object.keys(previsaoParaOMuse([p({})])[0]).sort()).toEqual([...CAMPOS_DO_MUSE.previsao].sort())
  })
})

describe('impacto', () => {
  const base = { categoria: 'Lazer', mes: '2026-12', valor: 80, teto: 200, gasto: 100, sobraDoMes: 1000 }
  it('cabe: o Levia faz a conta', () => {
    expect(impactoParaOMuse(base)).toEqual({ categoria: 'Lazer', mes: '2026-12', valor: 80, teto: 200, gasto: 100, restante: 100, restanteAposValor: 20, cabe: true, sobraDoMesAposValor: 920 })
  })
  it('cabe exatamente no limite; um centavo a mais não cabe', () => {
    expect(impactoParaOMuse({ ...base, valor: 100 }).cabe).toBe(true)
    const estoura = impactoParaOMuse({ ...base, valor: 100.01 })
    expect(estoura.cabe).toBe(false)
    expect(estoura.restanteAposValor).toBe(-0.01)
  })
  it('categoria já estourada: restante negativo e não cabe', () => {
    const r = impactoParaOMuse({ ...base, gasto: 250, valor: 10 })
    expect(r).toMatchObject({ restante: -50, restanteAposValor: -60, cabe: false })
  })
  it('sem teto, não há "cabe"; sem sobra do mês, a sobra fica nula', () => {
    expect(impactoParaOMuse({ ...base, teto: null, sobraDoMes: null })).toEqual({ categoria: 'Lazer', mes: '2026-12', valor: 80, teto: null, gasto: 100, restante: null, restanteAposValor: null, cabe: null, sobraDoMesAposValor: null })
  })
  it('arredonda centavos sem erro de ponto flutuante', () => {
    expect(impactoParaOMuse({ ...base, teto: 0.3, gasto: 0.1, valor: 0.2 })).toMatchObject({ restante: 0.2, restanteAposValor: 0, cabe: true })
  })
  it('só campos da lista branca', () => {
    expect(Object.keys(impactoParaOMuse(base)).sort()).toEqual([...CAMPOS_DO_MUSE.impacto].sort())
  })
})

describe('acharCategoria', () => {
  it('ignora maiúsculas e acentos e devolve o nome oficial', () => {
    expect(acharCategoria('educacao', ['Mercado', 'Educação'])).toBe('Educação')
    expect(acharCategoria('MERCADO', ['Mercado'])).toBe('Mercado')
  })
  it('nome que não existe, ou "Em processamento", é nulo', () => {
    expect(acharCategoria('Viagens', ['Mercado'])).toBeNull()
    expect(acharCategoria('Em processamento', ['Em processamento'])).toBeNull()
  })
})
