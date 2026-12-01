import { describe, expect, it } from 'vitest'
import { arvoreInvestimentos, instituicaoDe } from './investimentos'


describe('arvoreInvestimentos', () => {
  const lista = [
    { id: '1', nome: 'CPLE3', tipo: 'EQUITY', subtipo: 'STOCK', saldo: 300, valorAplicado: null, instituicao: 'Clear' },
    { id: '2', nome: 'HGBS11', tipo: 'EQUITY', subtipo: 'REAL_ESTATE_FUND', saldo: 100, valorAplicado: null, instituicao: 'Clear' },
    { id: '3', nome: 'Zerado', tipo: 'EQUITY', subtipo: 'STOCK', saldo: 0, valorAplicado: null, instituicao: 'Clear' },
    { id: '4', nome: 'CDB - NU FINANCEIRA S.A. - X', tipo: 'FIXED_INCOME', subtipo: 'CDB', saldo: 600, valorAplicado: 500, instituicao: 'Nubank' },
  ]
  it('agrupa por instituição, depois classe, e ignora saldo zero', () => {
    const arvore = arvoreInvestimentos(lista)
    expect(arvore.map((i) => i.rotulo)).toEqual(['Nubank', 'Clear'])
    const clear = arvore[1]
    expect(clear.total).toBe(400)
    expect(clear.pctTotal).toBe(40)
    expect(clear.classes.map((c) => c.rotulo)).toEqual(['Ações', 'Fundos imobiliários (FIIs)'])
    expect(clear.classes[0].pctInstituicao).toBe(75)
    expect(clear.classes[0].ativos.map((a) => a.nome)).toEqual(['CPLE3'])
  })
  it('guarda lucro quando há valor aplicado e porcentagens do ativo', () => {
    const nubank = arvoreInvestimentos(lista)[0]
    expect(nubank.classes[0].ativos[0].lucro).toBe(100)
    expect(nubank.classes[0].ativos[0].pctTotal).toBe(60)
  })
  it('usa o apelido da conexão como instituição, antes de deduzir', () => {
    expect(instituicaoDe({ nome: 'CPLE3', tipo: 'EQUITY', subtipo: 'STOCK', emissor: null, instituicao: 'Clear' })).toBe('Clear')
    expect(instituicaoDe({ nome: 'CPLE3', tipo: 'EQUITY', subtipo: 'STOCK', emissor: null })).toBe('Bolsa (B3)')
  })
  it('leva a categoria do ativo e quem ainda não tem, do mesmo tipo', () => {
    const l = [
      { id: 'a', nome: 'CPLE3', tipo: 'EQUITY', subtipo: 'STOCK', saldo: 300, valorAplicado: null, instituicao: 'Clear', categoria: ' Longo prazo ' },
      { id: 'b', nome: 'ITUB3', tipo: 'EQUITY', subtipo: 'STOCK', saldo: 200, valorAplicado: null, instituicao: 'Clear' },
    ]
    const [a, b] = arvoreInvestimentos(l)[0].classes[0].ativos
    expect(a.categoria).toBe('Longo prazo')
    expect(a.semCategoriaDoMesmoTipo).toEqual(['b'])
    expect(b.categoria).toBeNull()
    expect(b.semCategoriaDoMesmoTipo).toEqual([])
  })
})
