import { describe, expect, it } from 'vitest'
import {
  CATEGORIAS_RENDA_SUGERIDAS,
  SEM_CATEGORIA_RENDA,
  categoriasDeRendaProprias,
  categoriasProprias,
  gruposDeRenda,
  gruposDisponiveis,
  rendaDaCategoria,
} from './categorias'
import { classificar } from './classificar'
import { entradasDaCategoria, resumoDeRenda } from './renda'
import { resumoDoMes } from './resumo-mes'
import type { RegraUsuario, TransacaoBruta } from './tipos'

let n = 0
const t = (o: Partial<TransacaoBruta>): TransacaoBruta => ({
  id: `t${++n}`,
  descricao: 'Pix recebido',
  valor: 100,
  tipo: 'CREDIT',
  data: '2026-11-10T15:00:00.000Z',
  categoria: 'Transfers',
  contaTipo: 'BANK',
  ...o,
})
// Salário: o banco o chama de transferência da mesma pessoa.
const salario = (o: Partial<TransacaoBruta> = {}) => t({ descricao: 'Transferência Fulano', valor: 5000, categoria: 'Same person transfer', ...o })

const regraPorTrecho = (grupo: string, contem: string): RegraUsuario => ({ grupo, contem, natureza: 'renda' })
const regraPorCompra = (grupo: string, transacaoId: string): RegraUsuario => ({ grupo, transacaoId, natureza: 'renda' })

describe('categorias de renda: listas', () => {
  it('as sugeridas vêm primeiro e as da pessoa depois, sem repetir', () => {
    const regras = [{ grupo: 'Projeto PQF', natureza: 'renda' as const }, { grupo: 'Salário', natureza: 'renda' as const }]
    expect(gruposDeRenda(regras, ['Aluguel recebido'])).toEqual([...CATEGORIAS_RENDA_SUGERIDAS, 'Aluguel recebido', 'Projeto PQF'])
  })

  it('"Sem categoria" nunca vira categoria da pessoa', () => {
    expect(categoriasDeRendaProprias([], [SEM_CATEGORIA_RENDA, 'PQF'])).toEqual(['PQF'])
  })

  it('regras de renda não aparecem nas categorias de gasto, e as de gasto não aparecem nas de renda', () => {
    const regras = [
      { grupo: 'Projeto PQF', natureza: 'renda' as const },
      { grupo: 'Pet', natureza: 'gasto' as const },
      { grupo: 'Sem natureza' },
    ]
    expect(categoriasProprias(regras)).toEqual(['Pet', 'Sem natureza'])
    expect(gruposDisponiveis(regras)).not.toContain('Projeto PQF')
    expect(categoriasDeRendaProprias(regras)).toEqual(['Projeto PQF'])
  })

  it('o Levia traduz só os rendimentos do banco', () => {
    expect(rendaDaCategoria('Proceeds interests and dividends')).toBe('Rendimentos')
    expect(rendaDaCategoria('Transfers')).toBeNull()
    expect(rendaDaCategoria(null)).toBeNull()
  })
})

describe('classificar entradas', () => {
  it('entrada sem regra fica "Sem categoria"; gasto não tem categoria de renda', () => {
    expect(classificar(t({})).categoriaRenda).toBe(SEM_CATEGORIA_RENDA)
    expect(classificar(t({ valor: -30, tipo: 'DEBIT' })).categoriaRenda).toBeNull()
  })

  it('rendimento do banco vira "Rendimentos" sozinho, e a pessoa pode corrigir', () => {
    const rendimento = t({ valor: 3.4, categoria: 'Proceeds interests and dividends' })
    expect(classificar(rendimento).categoriaRenda).toBe('Rendimentos')
    const c = classificar(rendimento, [regraPorCompra('Outras rendas', rendimento.id)])
    expect(c.categoriaRenda).toBe('Outras rendas')
    expect(c.rendaPorRegra).toBe(true)
  })

  it('regra de renda por compra vale mais que a por trecho', () => {
    const a = t({ descricao: 'EMPRESA X PAGAMENTO' })
    const regras = [regraPorTrecho('Salário', 'empresa x'), regraPorCompra('13º salário', a.id)]
    expect(classificar(a, regras).categoriaRenda).toBe('13º salário')
    expect(classificar(t({ descricao: 'EMPRESA X PAGAMENTO' }), regras).categoriaRenda).toBe('Salário')
  })

  it('regra de gasto não classifica entrada, e regra de renda não classifica gasto', () => {
    const entrada = t({ descricao: 'Padaria Central' })
    const gasto = t({ descricao: 'Padaria Central', valor: -20, tipo: 'DEBIT', categoria: 'Eating out' })
    const regras: RegraUsuario[] = [
      { grupo: 'Mercado', contem: 'padaria central' },
      { grupo: 'Reembolso', contem: 'padaria central', natureza: 'renda' },
    ]
    expect(classificar(entrada, regras).categoriaRenda).toBe('Reembolso')
    expect(classificar(entrada, regras).porRegra).toBe(true) // a regra de gasto continua achada, mas não muda a natureza
    expect(classificar(gasto, regras).grupo).toBe('Mercado')
    expect(classificar(gasto, regras).categoriaRenda).toBeNull()
  })

  it('escolher categoria de renda numa transferência da mesma pessoa faz ela contar como entrada (como o "É renda")', () => {
    const s = salario()
    expect(classificar(s).natureza).toBe('transferencia_propria')
    const c = classificar(s, [regraPorCompra('Salário', s.id)])
    expect(c.natureza).toBe('entrada')
    expect(c.categoriaRenda).toBe('Salário')
  })

  it('regra de renda por trecho vale para as parecidas dos outros meses (o salário todo mês)', () => {
    const regras = [regraPorTrecho('Salário', 'transferencia fulano')]
    const novembro = salario()
    const dezembro = salario({ data: '2026-12-05T15:00:00.000Z' })
    expect(classificar(novembro, regras).natureza).toBe('entrada')
    expect(classificar(dezembro, regras).categoriaRenda).toBe('Salário')
  })

  it('regra de renda não muda nada em transação de cartão nem em gasto', () => {
    const regras = [regraPorTrecho('Reembolso', 'loja')]
    const cartaoCompra = t({ contaTipo: 'CREDIT', tipo: 'DEBIT', valor: 50, descricao: 'LOJA' })
    expect(classificar(cartaoCompra, regras).natureza).toBe('gasto')
    expect(classificar(cartaoCompra, regras).categoriaRenda).toBeNull()
  })

  it('já marcada "É renda" continua entrada, sem categoria até a pessoa escolher', () => {
    const marcada = salario({ renda: true })
    expect(classificar(marcada).natureza).toBe('entrada')
    expect(classificar(marcada).categoriaRenda).toBe(SEM_CATEGORIA_RENDA)
  })
})

describe('resumoDeRenda', () => {
  const regras = [regraPorTrecho('Salário', 'transferencia fulano')]
  const transacoes = [
    salario(),
    t({ valor: 300, descricao: 'Pix amigo' }),
    t({ valor: 2.5, categoria: 'Proceeds interests and dividends' }),
    t({ valor: 4, categoria: 'Proceeds interests and dividends' }),
    t({ valor: -80, tipo: 'DEBIT', descricao: 'Mercado', categoria: 'Groceries' }),
    t({ valor: 999, categoria: 'Investments', descricao: 'Resgate' }),
    salario({ data: '2026-10-05T15:00:00.000Z' }),
  ]

  it('divide o mês por categoria e deixa "Sem categoria" por último', () => {
    const r = resumoDeRenda(transacoes, '2026-11', regras)
    expect(r.porCategoria).toEqual([
      { categoria: 'Salário', total: 5000, quantidade: 1 },
      { categoria: 'Rendimentos', total: 6.5, quantidade: 2 },
      { categoria: SEM_CATEGORIA_RENDA, total: 300, quantidade: 1 },
    ])
    expect(r.semCategoria).toEqual({ quantidade: 1, total: 300 })
  })

  it('a soma das categorias (com "Sem categoria") bate com o "Entrou" do mês, em todos os meses', () => {
    for (const mes of ['2026-10', '2026-11', '2026-12']) {
      const r = resumoDeRenda(transacoes, mes, regras)
      expect(r.total).toBe(resumoDoMes(transacoes, mes, regras).entrou)
      expect(r.porCategoria.reduce((s, l) => s + l.total, 0)).toBeCloseTo(r.total, 2)
    }
  })

  it('sem regra nenhuma, o salário não marcado fica de fora (como hoje) e o total ainda bate', () => {
    const r = resumoDeRenda(transacoes, '2026-11', [])
    expect(r.total).toBe(resumoDoMes(transacoes, '2026-11', []).entrou)
    expect(r.porCategoria.map((l) => l.categoria)).toEqual(['Rendimentos', SEM_CATEGORIA_RENDA])
  })

  it('mês sem entradas devolve zeros', () => {
    const r = resumoDeRenda(transacoes, '2026-01', regras)
    expect(r).toEqual({ mes: '2026-01', total: 0, porCategoria: [], semCategoria: { quantidade: 0, total: 0 } })
  })
})

describe('entradasDaCategoria', () => {
  const regras = [regraPorTrecho('Salário', 'transferencia fulano')]
  const transacoes = [
    salario({ descricao: 'Transferência Fulano A', valor: 4000 }),
    salario({ descricao: 'Transferência Fulano B', valor: 1000 }),
    t({ valor: 500, descricao: 'Pix amigo' }),
  ]

  it('lista só as entradas da categoria no mês, da maior para a menor, e a soma bate com o card', () => {
    const r = entradasDaCategoria(transacoes, '2026-11', 'Salário', regras)
    expect(r.entradas.map((e) => e.descricao)).toEqual(['Transferência Fulano A', 'Transferência Fulano B'])
    expect(r.total).toBe(5000)
    expect(r.quantidade).toBe(2)
    const linha = resumoDeRenda(transacoes, '2026-11', regras).porCategoria.find((l) => l.categoria === 'Salário')
    expect(r.total).toBe(linha?.total)
    expect(r.participacao).toBeCloseTo((5000 / 5500) * 100, 5)
  })

  it('também abre "Sem categoria"', () => {
    const r = entradasDaCategoria(transacoes, '2026-11', SEM_CATEGORIA_RENDA, regras)
    expect(r.entradas.map((e) => e.descricao)).toEqual(['Pix amigo'])
  })
})

describe('"Interests charged" positivo (JCP/dividendo)', () => {
  it('entrada vira Rendimentos; juros cobrados (saída) continuam gasto', () => {
    const jcp = t({ descricao: 'JUROS S/ CAPITAL DE CLIENTES TAEE11', valor: 7.12, categoria: 'Interests charged' })
    expect(classificar(jcp)).toMatchObject({ natureza: 'entrada', categoriaRenda: 'Rendimentos' })
    const cobrado = t({ descricao: 'Juros cheque especial', valor: -7.12, tipo: 'DEBIT', categoria: 'Interests charged' })
    expect(classificar(cobrado)).toMatchObject({ natureza: 'gasto', categoriaRenda: null })
  })
})
