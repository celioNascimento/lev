import { describe, expect, it } from 'vitest'
import { montarPainelCartao } from './cartao'
import { GRUPO_EM_PROCESSAMENTO, ehEmProcessamento } from './categorias'
import { contarComprasPorCategoria, contarEntradasPorCategoria } from './categorias-uso'
import { corDoGrupo, COR_EM_PROCESSAMENTO, iconeDoGrupo } from './icone-categoria'
import { montarOrcamentos } from './orcamentos'
import { montarPainel } from './painel'
import { montarPrevisao } from './previsao'
import { resumoDeRenda } from './renda'
import { resumoDoMes } from './resumo-mes'
import { mediaPorGrupo } from './saude'
import type { TransacaoBruta } from './tipos'
import { validarGrupo } from './validar'

// A fatia "Em processamento": lançamento escondido de quem lê. Vale nos totais, mas é só uma fatia: sem tela, sem teto, sempre por último.

let n = 0
const tx = (o: Partial<TransacaoBruta>): TransacaoBruta => ({ id: `t${++n}`, descricao: 'Mercado Bom', valor: -50, tipo: 'DEBIT', data: '2026-11-10T15:00:00Z', categoria: 'Groceries', contaTipo: 'BANK', ...o })
const reservada = (o: Partial<TransacaoBruta> = {}) => tx({ descricao: 'Processando', categoria: null, reservada: true, ...o })
const mercado = (mes: string, valor: number) => tx({ data: `${mes}-10T15:00:00Z`, valor: -valor })

describe('Em processamento: resumo do mês', () => {
  it('entra no "Gastou" e fica sempre por último, mesmo sendo a maior fatia', () => {
    const r = resumoDoMes([tx({ valor: -50 }), tx({ valor: -20, categoria: 'Pharmacy' }), reservada({ valor: -900 })], '2026-11')
    expect(r.gastou).toBe(970)
    const nomes = r.porGrupo.map((g) => g.grupo)
    expect(nomes.at(-1)).toBe(GRUPO_EM_PROCESSAMENTO)
    expect(r.porGrupo.at(-1)?.total).toBe(900)
    expect(nomes).toHaveLength(3)
  })
  it('não vai para "Para revisar" (não é "Outros")', () => {
    expect(montarPainel([reservada()], '2026-11').revisar).toEqual([])
  })
  it('na linha do painel não compara com o mês anterior como categoria comum', () => {
    const p = montarPainel([reservada({ valor: -30 })], '2026-11')
    expect(p.linhas).toEqual([{ grupo: GRUPO_EM_PROCESSAMENTO, total: 30, quantidade: 1, anterior: 0 }])
  })
})

describe('Em processamento: de onde veio o dinheiro', () => {
  const entrada = (o: Partial<TransacaoBruta> = {}) => tx({ descricao: 'Pix recebido', valor: 100, tipo: 'CREDIT', categoria: 'Transfers', ...o })
  it('a entrada escondida vira a fatia "Em processamento", soma no total e vem depois de "Sem categoria"', () => {
    const r = resumoDeRenda([entrada({ valor: 300 }), entrada({ valor: 40 }), reservada({ valor: 9000, tipo: 'CREDIT' })], '2026-11')
    expect(r.total).toBe(9340)
    expect(r.porCategoria.map((c) => c.categoria).at(-1)).toBe(GRUPO_EM_PROCESSAMENTO)
    expect(r.porCategoria.at(-1)?.total).toBe(9000)
    expect(r.semCategoria.quantidade).toBe(2) // só as duas entradas comuns
  })
  it('o total das categorias continua batendo com o "Entrou" do mês', () => {
    const lista = [entrada({ valor: 300 }), reservada({ valor: 700, tipo: 'CREDIT' })]
    expect(resumoDeRenda(lista, '2026-11').total).toBe(resumoDoMes(lista, '2026-11').entrou)
  })
})

describe('Em processamento: fora de orçamento e contagens', () => {
  const lista = [mercado('2026-09', 300), mercado('2026-10', 300), mercado('2026-11', 300), ...['2026-09', '2026-10', '2026-11'].map((m) => reservada({ data: `${m}-12T15:00:00Z`, valor: -600 }))]
  it('não tem média, então não vira categoria orçável', () => {
    const medias = mediaPorGrupo(lista, '2026-12')
    expect(Object.keys(medias)).not.toContain(GRUPO_EM_PROCESSAMENTO)
    expect(Object.keys(medias)).toHaveLength(1)
  })
  it('a tela de orçamentos nunca lista a fatia, nem se ela vier nos dados', () => {
    const linhas = montarOrcamentos({ grupos: ['Mercado', GRUPO_EM_PROCESSAMENTO], medias: { [GRUPO_EM_PROCESSAMENTO]: { media: 10, mesesUsados: 1 } }, mediasSub: {}, orcamentos: {}, orcamentosSub: {} })
    expect(linhas.map((l) => l.grupo)).toEqual(['Mercado'])
  })
  it('não entra na contagem de compras nem de entradas por categoria', () => {
    expect(contarComprasPorCategoria([reservada(), mercado('2026-11', 10)], []).has(GRUPO_EM_PROCESSAMENTO)).toBe(false)
    expect(contarEntradasPorCategoria([reservada({ valor: 10, tipo: 'CREDIT' })], []).has(GRUPO_EM_PROCESSAMENTO)).toBe(false)
  })
})

describe('Em processamento: previsão', () => {
  const lista = ['2026-08', '2026-09', '2026-10'].flatMap((m) => [mercado(m, 300), reservada({ data: `${m}-12T15:00:00Z`, valor: -600 })])
  it('o que está oculto nos meses passados não vira média do futuro', () => {
    const p = montarPrevisao(lista, '2026-12', '2026-11')
    expect(p.porGrupo.map((g) => g.grupo)).not.toContain(GRUPO_EM_PROCESSAMENTO)
    expect(p.totalMedia).toBe(300)
  })
})

describe('Em processamento: cartão', () => {
  it('a fatia vem por último na lista de categorias do cartão', () => {
    const compra = (o: Partial<TransacaoBruta>) => tx({ contaTipo: 'CREDIT', tipo: 'CREDIT', valor: 100, ...o })
    const p = montarPainelCartao([compra({ valor: 10 }), compra({ valor: 500, reservada: true, categoria: null, descricao: 'Carregando' })], '2026-11', null)
    expect(p.grupos.map((g) => g.grupo).at(-1)).toBe(GRUPO_EM_PROCESSAMENTO)
    expect(p.total).toBe(510)
  })
})

describe('Em processamento: nome reservado, cor e ícone', () => {
  it('ninguém cria nem escolhe uma categoria com esse nome (qualquer caixa ou acento)', () => {
    for (const nome of ['Em processamento', 'em  PROCESSAMENTO', ' Em processamento ']) expect(validarGrupo(nome)).toMatchObject({ ok: false })
    expect(validarGrupo('Em processamento de dados')).toMatchObject({ ok: true })
  })
  it('é cinza e tem ícone próprio', () => {
    expect(corDoGrupo(GRUPO_EM_PROCESSAMENTO)).toBe(COR_EM_PROCESSAMENTO)
    expect(iconeDoGrupo(GRUPO_EM_PROCESSAMENTO)).toBe('processando')
  })
  it('ehEmProcessamento só reconhece o nome exato', () => {
    expect(ehEmProcessamento('Em processamento')).toBe(true)
    expect(ehEmProcessamento('Outros')).toBe(false)
  })
})
