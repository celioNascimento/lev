import { describe, expect, it } from 'vitest'
import type { Investimento } from './investimentos'
import { dadosDaInstituicao, ehOutros, fatiasDaRosca, slugInstituicao } from './investimentos-telas'

const lista: Investimento[] = [
  { id: 'a', nome: 'CPLE3', tipo: 'EQUITY', subtipo: 'STOCK', saldo: 3000, valorAplicado: null, instituicao: 'Clear' },
  { id: 'b', nome: 'ITUB3', tipo: 'EQUITY', subtipo: 'STOCK', saldo: 1000, valorAplicado: null, instituicao: 'Clear', categoria: 'Longo prazo' },
  { id: 'c', nome: 'CDB - NU FINANCEIRA S.A. - X', tipo: 'FIXED_INCOME', subtipo: 'CDB', saldo: 5000, valorAplicado: 4000, instituicao: 'Nubank' },
  { id: 'd', nome: 'VAZIO3', tipo: 'EQUITY', subtipo: 'STOCK', saldo: 0, valorAplicado: null, instituicao: 'Clear' },
]

describe('slugInstituicao', () => {
  it('tira acento, espaço e símbolo', () => {
    expect(slugInstituicao('Clear')).toBe('clear')
    expect(slugInstituicao('Bolsa (B3)')).toBe('bolsa-b3')
    expect(slugInstituicao('Tesouro Nacional')).toBe('tesouro-nacional')
    expect(slugInstituicao('Não informada')).toBe('nao-informada')
    expect(slugInstituicao('???')).toBe('instituicao')
  })
})

describe('fatiasDaRosca', () => {
  it('ordena do maior para o menor e as porcentagens somam 100', () => {
    const f = fatiasDaRosca([{ rotulo: 'A', total: 25 }, { rotulo: 'B', total: 75 }])
    expect(f.map((x) => x.rotulo)).toEqual(['B', 'A'])
    expect(f.map((x) => x.pct)).toEqual([75, 25])
  })
  it('ignora quem não tem saldo; uma fatia só vale 100%', () => {
    const f = fatiasDaRosca([{ rotulo: 'A', total: 10 }, { rotulo: 'Z', total: 0 }])
    expect(f).toEqual([{ rotulo: 'A', valor: 10, pct: 100, outros: false }])
  })
  it('com até 6 partes, nenhuma vira "Outros"', () => {
    const f = fatiasDaRosca(Array.from({ length: 6 }, (_, i) => ({ rotulo: `P${i}`, total: 10 + i })))
    expect(f).toHaveLength(6)
    expect(f.some((x) => x.outros)).toBe(false)
  })
  it('com mais de 6, junta da 6ª em diante em "Outros" sem perder valor', () => {
    const partes = Array.from({ length: 8 }, (_, i) => ({ rotulo: `P${i}`, total: 100 - i * 10 }))
    const f = fatiasDaRosca(partes)
    expect(f).toHaveLength(6)
    expect(f[5]).toMatchObject({ rotulo: 'Outros', outros: true, valor: 50 + 40 + 30 })
    expect(f.reduce((s, x) => s + x.valor, 0)).toBe(partes.reduce((s, p) => s + p.total, 0))
  })
  it('sem partes, devolve vazio', () => {
    expect(fatiasDaRosca([])).toEqual([])
  })
})

describe('ehOutros', () => {
  it('só marca a partir da 6ª posição quando há mais de 6', () => {
    expect(ehOutros(5, 6)).toBe(false)
    expect(ehOutros(4, 7)).toBe(false)
    expect(ehOutros(5, 7)).toBe(true)
    expect(ehOutros(6, 7)).toBe(true)
  })
})

describe('dadosDaInstituicao', () => {
  it('traz a instituição, o trio só dela e as categorias da carteira toda', () => {
    const d = dadosDaInstituicao(lista, 'clear')
    expect(d?.instituicao.rotulo).toBe('Clear')
    expect(d?.instituicao.total).toBe(4000)
    expect(d?.painel.total).toBe(4000)
    expect(d?.painel.quantidade).toBe(2)
    expect(d?.sugestoes).toEqual(['Longo prazo'])
  })
  it('o trio considera só o aplicado informado da instituição', () => {
    const d = dadosDaInstituicao(lista, 'nubank')
    expect(d?.painel.aplicado).toBe(4000)
    expect(d?.painel.lucro).toBe(1000)
  })
  it('instituição inexistente devolve null', () => {
    expect(dadosDaInstituicao(lista, 'xp')).toBeNull()
  })
  it('instituição só com saldo zerado não existe', () => {
    expect(dadosDaInstituicao([{ id: 'z', nome: 'X', tipo: 'EQUITY', subtipo: 'STOCK', saldo: 0, valorAplicado: null, instituicao: 'Zero' }], 'zero')).toBeNull()
  })
})
