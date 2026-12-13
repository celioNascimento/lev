import { describe, expect, it } from 'vitest'
import type { ItemAtencao } from './atencao'
import { alternarFonte, fontesDoPapel, resolverFontesFora, separarComFaixa, validarFontesFora } from './faixa'

const hoje = '2026-12-04'
const item = (id: string, fonte: ItemAtencao['fonte'], dia: string, o: Partial<ItemAtencao> = {}): ItemAtencao => ({ id, fonte, titulo: id, detalhe: '', dia, hora: null, dependeDela: false, agora: false, href: '/', icone: 'contas', ...o })

describe('fontesDoPapel', () => {
  it('adulto tem todas; filho e tablet só as do Quadro e os aniversários (sem finanças, veículos, pedidos e Muse)', () => {
    expect(fontesDoPapel('adulto')).toEqual(['conta', 'fatura', 'agenda', 'lembrete', 'tarefa', 'pedido', 'aniversario', 'muse', 'veiculo'])
    for (const papel of ['filho', 'quadro'] as const) expect(fontesDoPapel(papel)).toEqual(['agenda', 'lembrete', 'tarefa', 'aniversario'])
  })
})

describe('resolverFontesFora', () => {
  it('sem nada salvo ou com lixo, todas ficam ligadas', () => {
    for (const salvo of [null, undefined, 'x', 3, {}, []]) expect(resolverFontesFora(salvo, 'adulto')).toEqual([])
  })

  it('ignora o que não existe, o que o papel não vê e repetidos, e segue a ordem do catálogo', () => {
    expect(resolverFontesFora(['veiculo', 'xpto', 3, 'conta', 'conta', null], 'adulto')).toEqual(['conta', 'veiculo'])
    expect(resolverFontesFora(['conta', 'agenda'], 'filho')).toEqual(['agenda'])
  })
})

describe('validarFontesFora', () => {
  it('aceita lista vazia (tudo ligado) e fontes do papel', () => {
    expect(validarFontesFora([], 'adulto')).toEqual({ ok: true, fora: [] })
    expect(validarFontesFora(['agenda', 'conta'], 'adulto')).toEqual({ ok: true, fora: ['conta', 'agenda'] })
  })

  it('recusa lixo, fonte desconhecida, repetida ou de outro papel', () => {
    for (const entrada of [null, 'conta', [1], ['xpto'], ['conta', 'conta'], new Array(20).fill('conta')]) expect(validarFontesFora(entrada, 'adulto').ok).toBe(false)
    expect(validarFontesFora(['conta'], 'filho').ok).toBe(false)
    expect(validarFontesFora(['pedido'], 'quadro').ok).toBe(false)
  })
})

describe('alternarFonte', () => {
  it('desliga e volta a ligar', () => {
    expect(alternarFonte([], 'agenda')).toEqual(['agenda'])
    expect(alternarFonte(['agenda', 'conta'], 'agenda')).toEqual(['conta'])
  })
})

describe('separarComFaixa', () => {
  const itens = [item('c1', 'conta', '2026-12-01'), item('a1', 'agenda', hoje), item('a2', 'agenda', '2026-12-06'), item('v1', 'veiculo', '2026-12-08')]

  it('sem fonte desligada é igual à separação de sempre', () => {
    const r = separarComFaixa(itens, hoje, [])
    expect(r.urgentes.map((i) => i.id)).toEqual(['c1', 'a1'])
    expect(r.proximos.map((i) => i.id)).toEqual(['a2', 'v1'])
  })

  it('fonte desligada sai da faixa e os itens dela, mesmo atrasados, vão para os próximos dias', () => {
    const r = separarComFaixa(itens, hoje, ['conta'])
    expect(r.urgentes.map((i) => i.id)).toEqual(['a1'])
    expect(r.proximos.map((i) => i.id)).toEqual(['a2', 'v1', 'c1'])
  })

  it('nenhum item se perde: faixa + próximos cobrem tudo o que está no horizonte', () => {
    const r = separarComFaixa(itens, hoje, ['conta', 'agenda', 'veiculo'])
    expect(r.urgentes).toEqual([])
    expect(r.proximos).toHaveLength(itens.length)
  })

  it('convite sem resposta (agora) só sobe para a faixa se a agenda estiver ligada', () => {
    const convite = item('conv', 'agenda', '2026-12-06', { agora: true })
    expect(separarComFaixa([convite], hoje, []).urgentes).toHaveLength(1)
    expect(separarComFaixa([convite], hoje, ['agenda'])).toEqual({ urgentes: [], proximos: [convite] })
  })
})
