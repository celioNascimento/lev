import { describe, expect, it } from 'vitest'
import { agruparPorLoja, jaComprados, lojasUsadas, podeMexerNaLista, validarNovoItem, type ItemCompra } from './compras'

const item = (o: Partial<ItemCompra> & { id: string }): ItemCompra => ({ nome: 'Leite', loja: null, quantidade: null, comprado: false, compradoPor: null, criadaEm: '2026-12-01T10:00:00Z', ...o })

describe('validarNovoItem', () => {
  it('exige o nome e limpa os espaços', () => {
    expect(validarNovoItem({ nome: '   ' })).toEqual({ ok: false, erro: 'Escreva o que falta comprar.' })
    expect(validarNovoItem({ nome: '  Leite   integral ', loja: ' Mercado ', quantidade: ' 2 caixas ' })).toEqual({ ok: true, valor: { nome: 'Leite integral', loja: 'Mercado', quantidade: '2 caixas' } })
  })
  it('loja e quantidade em branco viram nulos', () => {
    expect(validarNovoItem({ nome: 'Pão', loja: '', quantidade: '  ' })).toEqual({ ok: true, valor: { nome: 'Pão', loja: null, quantidade: null } })
  })
  it('recusa textos longos e valores que não são texto', () => {
    expect(validarNovoItem({ nome: 'a'.repeat(81) }).ok).toBe(false)
    expect(validarNovoItem({ nome: 'ok', loja: 'a'.repeat(41) }).ok).toBe(false)
    expect(validarNovoItem({ nome: 'ok', quantidade: 'a'.repeat(31) }).ok).toBe(false)
    expect(validarNovoItem({ nome: 42 }).ok).toBe(false)
  })
})

describe('podeMexerNaLista', () => {
  it('só o tablet da parede não mexe', () => {
    expect(podeMexerNaLista('adulto')).toBe(true)
    expect(podeMexerNaLista('filho')).toBe(true)
    expect(podeMexerNaLista('quadro')).toBe(false)
  })
})

describe('agruparPorLoja', () => {
  it('separa por loja sem ligar para acento ou maiúscula, e põe "sem loja" por último', () => {
    const grupos = agruparPorLoja([
      item({ id: '1', loja: null }),
      item({ id: '2', loja: 'Farmácia' }),
      item({ id: '3', loja: 'mercado' }),
      item({ id: '4', loja: 'Mercado' }),
      item({ id: '5', loja: 'farmacia' }),
    ])
    expect(grupos.map((g) => [g.loja, g.itens.map((i) => i.id)])).toEqual([
      ['Farmácia', ['2', '5']],
      ['mercado', ['3', '4']],
      [null, ['1']],
    ])
  })
  it('deixa os comprados de fora e ordena do mais antigo para o mais novo', () => {
    const grupos = agruparPorLoja([item({ id: 'b', criadaEm: '2026-12-02T00:00:00Z' }), item({ id: 'a', criadaEm: '2026-12-01T00:00:00Z' }), item({ id: 'c', comprado: true })])
    expect(grupos).toHaveLength(1)
    expect(grupos[0].itens.map((i) => i.id)).toEqual(['a', 'b'])
  })
  it('lista vazia não tem grupos', () => expect(agruparPorLoja([])).toEqual([]))
})

describe('jaComprados e lojasUsadas', () => {
  it('jaComprados traz só os comprados, o mais recente primeiro', () => {
    const r = jaComprados([item({ id: '1', comprado: true, criadaEm: '2026-12-01T00:00:00Z' }), item({ id: '2', comprado: true, criadaEm: '2026-12-03T00:00:00Z' }), item({ id: '3' })])
    expect(r.map((i) => i.id)).toEqual(['2', '1'])
  })
  it('lojasUsadas não repete e ordena', () => {
    expect(lojasUsadas([item({ id: '1', loja: 'Mercado' }), item({ id: '2', loja: 'mercado' }), item({ id: '3', loja: 'Açougue' }), item({ id: '4' })])).toEqual(['Açougue', 'Mercado'])
  })
})
