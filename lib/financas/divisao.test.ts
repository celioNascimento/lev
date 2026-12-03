import { describe, expect, it } from 'vitest'
import { classificar } from './classificar'
import { expandirPartes, idDoLancamento, linhasIniciais, montarEnvio, origemDoId, resolverDivisao, restoDaDivisao, restoDasLinhas, validarPartes, type DivisaoSalva } from './divisao'
import { contarEntradasPorCategoria } from './categorias-uso'
import { gastosDaCategoria } from './gastos-categoria'
import { resumoDeRenda } from './renda'
import { resumoDoMes } from './resumo-mes'
import type { ParteDividida, TransacaoBruta } from './tipos'

let n = 0
const t = (o: Partial<TransacaoBruta>): TransacaoBruta => ({
  id: `t${++n}`,
  descricao: 'Transferência Célio',
  valor: 4775.45,
  tipo: 'CREDIT',
  data: '2026-11-29T00:40:26.991Z',
  categoria: 'Same person transfer',
  contaTipo: 'BANK',
  ...o,
})
const salario13: ParteDividida[] = [
  { grupo: 'Salário', sub: null, natureza: 'renda', valor: 3000 },
  { grupo: '13º salário', sub: null, natureza: 'renda', valor: 1775.45 },
]
const soma = (xs: number[]) => Math.round(xs.reduce((s, x) => s + Math.round(x * 100), 0)) / 100

describe('validarPartes', () => {
  it('aceita salário + 13º que somam o total (o caso real de novembro)', () => {
    const r = validarPartes(4775.45, salario13)
    expect(r.ok).toBe(true)
  })
  it('recusa soma diferente, menos de 2 partes, parte sem categoria ou sem valor e naturezas misturadas', () => {
    expect(validarPartes(4775.45, [{ grupo: 'Salário', natureza: 'renda', valor: 3000 }, { grupo: '13º salário', natureza: 'renda', valor: 1775 }]).ok).toBe(false)
    expect(validarPartes(100, [{ grupo: 'Mercado', natureza: 'gasto', valor: 100 }]).ok).toBe(false)
    expect(validarPartes(100, [{ grupo: '', natureza: 'gasto', valor: 50 }, { grupo: 'Mercado', natureza: 'gasto', valor: 50 }]).ok).toBe(false)
    expect(validarPartes(100, [{ grupo: 'A', natureza: 'gasto', valor: 0 }, { grupo: 'B', natureza: 'gasto', valor: 100 }]).ok).toBe(false)
    expect(validarPartes(100, [{ grupo: 'A', natureza: 'gasto', valor: 50 }, { grupo: 'B', natureza: 'renda', valor: 50 }]).ok).toBe(false)
  })
  it('conta centavos sem erro de ponto flutuante (0,1 + 0,2)', () => {
    expect(validarPartes(0.3, [{ grupo: 'A', natureza: 'gasto', valor: 0.1 }, { grupo: 'B', natureza: 'gasto', valor: 0.2 }]).ok).toBe(true)
  })
})

describe('restoDaDivisao', () => {
  it('é o que falta para chegar ao total, nunca negativo', () => {
    expect(restoDaDivisao(4775.45, [3000])).toBe(1775.45)
    expect(restoDaDivisao(100, [60, 50])).toBe(0)
    expect(restoDaDivisao(0.3, [0.1])).toBe(0.2)
  })
})

describe('resolverDivisao', () => {
  it('no mesmo total devolve os valores salvos', () => {
    const d: DivisaoSalva = { base: 4775.45, partes: salario13 }
    expect(resolverDivisao(4775.45, d)?.map((p) => p.valor)).toEqual([3000, 1775.45])
  })
  it('em outro total (parcela) aplica a proporção e a última completa o centavo', () => {
    const d: DivisaoSalva = { base: 100, partes: [{ grupo: 'A', sub: null, natureza: 'gasto', valor: 33.33 }, { grupo: 'B', sub: null, natureza: 'gasto', valor: 33.33 }, { grupo: 'C', sub: null, natureza: 'gasto', valor: 33.34 }] }
    for (const total of [100, 99.99, 33.34, 250.1, 0.07]) {
      const r = resolverDivisao(total, d)
      if (!r) continue
      expect(soma(r.map((p) => p.valor))).toBe(total)
    }
  })
  it('não divide quando alguma parte sumiria ou o total é zero', () => {
    const d: DivisaoSalva = { base: 100, partes: [{ grupo: 'A', sub: null, natureza: 'gasto', valor: 99.99 }, { grupo: 'B', sub: null, natureza: 'gasto', valor: 0.01 }] }
    expect(resolverDivisao(0.01, d)).toBeNull()
    expect(resolverDivisao(0, d)).toBeNull()
  })
})

describe('expandirPartes + classificar: a soma das categorias é sempre o total', () => {
  it('entrada de R$ 4.775,45: "Entrou" não muda e as categorias de renda somam o mesmo valor', () => {
    const inteira = t({ divisao: salario13 })
    const outra = t({ descricao: 'Pix recebido', valor: 104.7, categoria: 'Transfers', id: 'outra' })
    const partes = expandirPartes([inteira, outra])
    expect(partes).toHaveLength(3)
    const antes = resumoDoMes([{ ...inteira, divisao: undefined, renda: true }, outra], '2026-11')
    const depois = resumoDoMes(partes, '2026-11')
    expect(depois.entrou).toBe(antes.entrou)
    const renda = resumoDeRenda(partes, '2026-11')
    expect(renda.total).toBe(depois.entrou)
    expect(soma(renda.porCategoria.map((l) => l.total))).toBe(renda.total)
    expect(renda.porCategoria.find((l) => l.categoria === 'Salário')?.total).toBe(3000)
    expect(renda.porCategoria.find((l) => l.categoria === '13º salário')?.total).toBe(1775.45)
  })

  it('a parte de renda vale como entrada mesmo na "transferência da mesma pessoa" e conta uma entrada por categoria', () => {
    const partes = expandirPartes([t({ divisao: salario13 })])
    expect(partes.map((p) => classificar(p).natureza)).toEqual(['entrada', 'entrada'])
    expect(partes.map((p) => classificar(p).categoriaRenda)).toEqual(['Salário', '13º salário'])
    expect([...contarEntradasPorCategoria(partes, []).entries()]).toEqual([['Salário', 1], ['13º salário', 1]])
  })

  it('gasto no cartão dividido: soma das categorias = total e a tela da categoria mostra o valor da parte', () => {
    const compra = t({ id: 'c1', descricao: 'Mercado Casa', valor: 200, tipo: 'DEBIT', categoria: 'Groceries', contaTipo: 'CREDIT', data: '2026-11-10T15:00:00.000Z', divisao: [{ grupo: 'Mercado', sub: null, natureza: 'gasto', valor: 150.5 }, { grupo: 'Casa e contas', sub: 'Limpeza', natureza: 'gasto', valor: 49.5 }] })
    const partes = expandirPartes([compra])
    const resumo = resumoDoMes(partes, '2026-11')
    expect(resumo.gastou).toBe(200)
    expect(soma(resumo.porGrupo.map((g) => g.total))).toBe(200)
    expect(gastosDaCategoria(partes, '2026-11', 'Mercado').total).toBe(150.5)
    const casa = gastosDaCategoria(partes, '2026-11', 'Casa e contas')
    expect(casa.total).toBe(49.5)
    expect(casa.gastos[0].id).toBe('c1#2')
    expect(casa.porSub).toEqual([{ sub: 'Limpeza', total: 49.5, quantidade: 1 }])
  })

  it('a parte guarda o lançamento de origem e o resto das marcas; sem divisão nada muda', () => {
    const inteira = t({ id: 'o1', tags: ['x'], divisao: salario13 })
    const [a, b] = expandirPartes([inteira])
    expect(idDoLancamento(a)).toBe('o1')
    expect(a.id).toBe('o1#1')
    expect(b.parte).toMatchObject({ origemId: 'o1', ordem: 2, de: 2 })
    expect(b.tags).toEqual(['x'])
    expect(b.divisao).toBeUndefined()
    const comum = t({ id: 'comum' })
    expect(expandirPartes([comum])).toEqual([comum])
    expect(idDoLancamento(comum)).toBe('comum')
  })

  it('compra negativa (conta corrente) mantém o sinal em cada parte', () => {
    const debito = t({ id: 'd1', valor: -90, tipo: 'DEBIT', categoria: 'Groceries', divisao: [{ grupo: 'Mercado', sub: null, natureza: 'gasto', valor: 60 }, { grupo: 'Casa e contas', sub: null, natureza: 'gasto', valor: 30 }] })
    const partes = expandirPartes([debito])
    expect(partes.map((p) => p.valor)).toEqual([-60, -30])
    expect(resumoDoMes(partes, '2026-11').gastou).toBe(90)
  })
})

describe('formulário da divisão', () => {
  it('ao digitar o salário, o resto aparece na última parte (o caso de novembro)', () => {
    expect(restoDasLinhas(4775.45, [{ grupo: 'Salário', sub: '', valor: '3.000,00' }, { grupo: '', sub: '', valor: '' }])).toBe(1775.45)
    expect(restoDasLinhas(4775.45, [{ grupo: '', sub: '', valor: '' }, { grupo: '', sub: '', valor: '' }])).toBe(4775.45)
    expect(restoDasLinhas(100, [{ grupo: 'A', sub: '', valor: '150' }, { grupo: '', sub: '', valor: '' }])).toBe(0)
  })
  it('monta o envio com o resto na última e recusa categoria faltando ou resto zerado', () => {
    const ok = montarEnvio(4775.45, 'renda', [{ grupo: 'Salário', sub: '', valor: '3000' }, { grupo: '13º salário', sub: '', valor: '' }])
    expect(ok).toEqual({ ok: true, partes: [{ grupo: 'Salário', sub: null, natureza: 'renda', valor: 3000 }, { grupo: '13º salário', sub: null, natureza: 'renda', valor: 1775.45 }] })
    expect(montarEnvio(4775.45, 'renda', [{ grupo: 'Salário', sub: '', valor: '3000' }, { grupo: '', sub: '', valor: '' }]).ok).toBe(false)
    expect(montarEnvio(100, 'gasto', [{ grupo: 'A', sub: '', valor: '100' }, { grupo: 'B', sub: '', valor: '' }]).ok).toBe(false)
    expect(montarEnvio(100, 'gasto', [{ grupo: 'A', sub: '', valor: 'abc' }, { grupo: 'B', sub: '', valor: '' }]).ok).toBe(false)
  })
  it('com 3 partes a soma continua igual ao total', () => {
    const r = montarEnvio(300.1, 'gasto', [{ grupo: 'A', sub: '', valor: '100,05' }, { grupo: 'B', sub: 'x', valor: '100,03' }, { grupo: 'C', sub: '', valor: '' }])
    expect(r.ok && soma(r.partes.map((p) => p.valor))).toBe(300.1)
  })
  it('linhas iniciais: as partes existentes, ou duas vazias', () => {
    expect(linhasIniciais(null, String)).toHaveLength(2)
    expect(linhasIniciais(salario13, (n) => String(n))[1]).toEqual({ grupo: '13º salário', sub: '', valor: '1775.45' })
  })
  it('origemDoId tira o sufixo da parte', () => {
    expect(origemDoId('abc#2')).toBe('abc')
    expect(origemDoId('abc')).toBe('abc')
  })
})

describe('previsão: compra parcelada dividida', () => {
  it('cada parte projeta as parcelas que faltam na sua categoria e a soma é a parcela inteira, mesmo com partes iguais', async () => {
    const { parcelasDoMes } = await import('./previsao')
    const parcela = t({
      id: 'pc1', descricao: 'Sofá 2/4', valor: 100, tipo: 'DEBIT', categoria: 'Houseware', contaTipo: 'CREDIT', data: '2026-10-10T15:00:00.000Z',
      parcela: { atual: 2, total: 4 },
      divisao: [{ grupo: 'Casa e contas', sub: null, natureza: 'gasto', valor: 50 }, { grupo: 'Compras', sub: null, natureza: 'gasto', valor: 50 }],
    })
    const previstas = parcelasDoMes(expandirPartes([parcela]), '2026-12', '2026-11')
    expect(previstas.map((p) => p.grupo).sort()).toEqual(['Casa e contas', 'Compras'])
    expect(soma(previstas.map((p) => p.valor))).toBe(100)
  })
})
