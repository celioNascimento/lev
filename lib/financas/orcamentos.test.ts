import { describe, expect, it } from 'vitest'
import { chaveOrcamento, montarOrcamentos } from './orcamentos'

const vazio = { grupos: [], medias: {}, mediasSub: {}, orcamentos: {}, orcamentosSub: {} }

describe('montarOrcamentos', () => {
  it('categoria com média vem aberta, com o teto sugerido arredondado de 10 em 10', () => {
    const [mercado] = montarOrcamentos({ ...vazio, grupos: ['Mercado'], medias: { Mercado: { media: 912.34, mesesUsados: 3 } } })
    expect(mercado).toMatchObject({ grupo: 'Mercado', media: 912.34, mesesUsados: 3, sugerido: 920, salvo: null, aberto: true })
  })

  it('categoria sem média fica recolhida e sem sugestão, mas continua na lista', () => {
    const [pet] = montarOrcamentos({ ...vazio, grupos: ['Pet'] })
    expect(pet).toMatchObject({ grupo: 'Pet', media: null, sugerido: null, salvo: null, aberto: false, subs: [] })
  })

  it('traz o teto já salvo, mesmo sem média, e não abre a linha por isso', () => {
    const [pet] = montarOrcamentos({ ...vazio, grupos: ['Pet'], orcamentos: { Pet: 250 } })
    expect(pet).toMatchObject({ salvo: 250, aberto: false, sugerido: null })
  })

  it('inclui categorias que só aparecem na média ou no teto salvo (ex.: criada pela pessoa)', () => {
    const r = montarOrcamentos({ ...vazio, grupos: ['Mercado'], medias: { Viagem: { media: 100, mesesUsados: 1 } }, orcamentos: { Festa: 80 } })
    expect(r.map((l) => l.grupo).sort()).toEqual(['Festa', 'Mercado', 'Viagem'])
  })

  it('ordena: abertas primeiro (maior média antes), depois as com teto salvo, depois por nome', () => {
    const r = montarOrcamentos({
      ...vazio,
      grupos: ['Zeta', 'Alfa', 'Beta', 'Gama'],
      medias: { Gama: { media: 50, mesesUsados: 3 }, Beta: { media: 500, mesesUsados: 3 } },
      orcamentos: { Zeta: 10 },
    })
    expect(r.map((l) => l.grupo)).toEqual(['Beta', 'Gama', 'Zeta', 'Alfa'])
  })

  it('subcategorias: as que têm média, com sugestão, e as já salvas; maior média primeiro', () => {
    const [casa] = montarOrcamentos({
      ...vazio,
      grupos: ['Casa e contas'],
      medias: { 'Casa e contas': { media: 1500, mesesUsados: 3 } },
      mediasSub: { 'Casa e contas': { Energia: { media: 201.5, mesesUsados: 3 }, Condomínio: { media: 600, mesesUsados: 3 } } },
      orcamentosSub: { 'Casa e contas': { Energia: 220, Água: 90 } },
    })
    expect(casa.subs).toEqual([
      { sub: 'Condomínio', media: 600, sugerido: 600, salvo: null },
      { sub: 'Energia', media: 201.5, sugerido: 210, salvo: 220 },
      { sub: 'Água', media: null, sugerido: null, salvo: 90 },
    ])
  })

  it('sem nada, devolve lista vazia', () => {
    expect(montarOrcamentos(vazio)).toEqual([])
  })
})

describe('chaveOrcamento', () => {
  it('separa grupo e subcategoria sem confundir nomes parecidos', () => {
    expect(chaveOrcamento('Casa')).toBe('Casa')
    expect(chaveOrcamento('Casa', null)).toBe('Casa')
    expect(chaveOrcamento('Casa', 'Água')).not.toBe(chaveOrcamento('Casa Água'))
  })
})

describe('montarOrcamentos: linhas excluídas', () => {
  const base = { ...vazio, grupos: ['Mercado', 'Pet'], medias: { Mercado: { media: 900, mesesUsados: 3 } }, mediasSub: { Mercado: { Padaria: { media: 50, mesesUsados: 3 }, Feira: { media: 80, mesesUsados: 3 } } }, orcamentos: { Pet: 100 }, orcamentosSub: { Mercado: { Feira: 90 } } }
  it('sem excluídas, nada muda', () => {
    expect(montarOrcamentos(base).map((l) => l.grupo).sort()).toEqual(['Mercado', 'Pet'])
  })
  it('categoria excluída some, mesmo com média, teto salvo e subcategorias', () => {
    const r = montarOrcamentos({ ...base, excluidos: { grupos: ['Mercado'], subs: {} } })
    expect(r.map((l) => l.grupo)).toEqual(['Pet'])
  })
  it('subcategoria excluída some só ela; a categoria e as outras ficam', () => {
    const [mercado] = montarOrcamentos({ ...base, excluidos: { grupos: [], subs: { Mercado: ['Feira'] } } })
    expect(mercado.grupo).toBe('Mercado')
    expect(mercado.subs.map((s) => s.sub)).toEqual(['Padaria'])
  })
})
