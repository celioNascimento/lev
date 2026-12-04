import { describe, expect, it } from 'vitest'
import { alternarBloco, CATALOGO, disposicaoPadrao, moverBloco, pecasDaHome, resolverDisposicao, validarDisposicao } from './blocos'

describe('disposicaoPadrao', () => {
  it('adulto vê todos os blocos, ligados, na ordem do catálogo', () => {
    expect(disposicaoPadrao('adulto')).toEqual(CATALOGO.map((b) => ({ id: b.id, ligado: true })))
  })

  it('filho e tablet só têm o que pede atenção', () => {
    expect(disposicaoPadrao('filho')).toEqual([{ id: 'atencao', ligado: true }])
    expect(disposicaoPadrao('quadro')).toEqual([{ id: 'atencao', ligado: true }])
  })

  it('o catálogo não repete ids', () => {
    expect(new Set(CATALOGO.map((b) => b.id)).size).toBe(CATALOGO.length)
  })
})

describe('resolverDisposicao', () => {
  it('sem nada salvo (ou lixo), devolve o padrão', () => {
    for (const salvo of [undefined, null, 'x', 7, {}, []]) expect(resolverDisposicao(salvo, 'adulto')).toEqual(disposicaoPadrao('adulto'))
  })

  it('respeita a ordem e o liga/desliga salvos e põe os blocos novos no fim, ligados', () => {
    const r = resolverDisposicao([{ id: 'saldo', ligado: false }, { id: 'atencao', ligado: true }], 'adulto')
    expect(r.slice(0, 2)).toEqual([{ id: 'saldo', ligado: false }, { id: 'atencao', ligado: true }])
    expect(r).toHaveLength(CATALOGO.length)
    expect(r.slice(2).every((e) => e.ligado)).toBe(true)
  })

  it('ignora bloco que não existe, repetido, de outro papel ou mal formado', () => {
    const r = resolverDisposicao([{ id: 'inexistente', ligado: true }, { id: 'atencao', ligado: false }, { id: 'atencao', ligado: true }, null, 3, { ligado: true }, { id: 'saldo', ligado: true }], 'filho')
    expect(r).toEqual([{ id: 'atencao', ligado: false }])
  })

  it('"ligado" que não é false conta como ligado', () => {
    expect(resolverDisposicao([{ id: 'atencao' }], 'filho')).toEqual([{ id: 'atencao', ligado: true }])
  })
})

describe('validarDisposicao', () => {
  it('aceita uma disposição boa e completa o que faltou', () => {
    const r = validarDisposicao([{ id: 'investimentos', ligado: true }], 'adulto')
    expect(r.ok && r.escolhas[0]).toEqual({ id: 'investimentos', ligado: true })
    expect(r.ok && r.escolhas).toHaveLength(CATALOGO.length)
  })

  it.each([
    ['não é lista', 'x'],
    ['lista vazia', []],
    ['id desconhecido', [{ id: 'x', ligado: true }]],
    ['repetido', [{ id: 'saldo', ligado: true }, { id: 'saldo', ligado: false }]],
    ['ligado que não é booleano', [{ id: 'saldo', ligado: 'sim' }]],
    ['item que não é objeto', [1]],
    ['maior que o catálogo', Array.from({ length: CATALOGO.length + 1 }, () => ({ id: 'saldo', ligado: true }))],
  ])('recusa: %s', (_nome, entrada) => {
    expect(validarDisposicao(entrada, 'adulto').ok).toBe(false)
  })

  it('recusa bloco que o papel não pode ter', () => {
    expect(validarDisposicao([{ id: 'saldo', ligado: true }], 'filho').ok).toBe(false)
  })
})

describe('alternarBloco e moverBloco', () => {
  const base = disposicaoPadrao('adulto')

  it('alterna só o bloco pedido e não muda a lista original', () => {
    const r = alternarBloco(base, 'fatura')
    expect(r.find((e) => e.id === 'fatura')?.ligado).toBe(false)
    expect(r.filter((e) => !e.ligado)).toHaveLength(1)
    expect(base.every((e) => e.ligado)).toBe(true)
  })

  it('sobe e desce trocando com o vizinho', () => {
    expect(moverBloco(base, 'saldo', -1).map((e) => e.id).slice(0, 2)).toEqual(['saldo', 'atencao'])
    expect(moverBloco(base, 'atencao', 1).map((e) => e.id).slice(0, 2)).toEqual(['saldo', 'atencao'])
  })

  it('no começo não sobe e no fim não desce', () => {
    expect(moverBloco(base, 'atencao', -1)).toEqual(base)
    expect(moverBloco(base, base[base.length - 1].id, 1)).toEqual(base)
    expect(moverBloco(base, 'atencao', 1)).not.toBe(base)
  })
})

describe('pecasDaHome', () => {
  it('no padrão: atenção, as fichas juntas e os projetos ativos', () => {
    expect(pecasDaHome(disposicaoPadrao('adulto'))).toEqual([
      { tipo: 'cartao', id: 'atencao' },
      { tipo: 'fichas', ids: ['saldo', 'fatura', 'falta-pagar', 'investimentos', 'falta-projetos'] },
      { tipo: 'cartao', id: 'projetos-ativos' },
    ])
  })

  it('a pessoa que quer "falta pagar" no topo e a urgência abaixo', () => {
    const escolhas = resolverDisposicao([{ id: 'falta-pagar', ligado: true }, { id: 'atencao', ligado: true }], 'adulto')
    expect(pecasDaHome(escolhas).slice(0, 2)).toEqual([{ tipo: 'fichas', ids: ['falta-pagar'] }, { tipo: 'cartao', id: 'atencao' }])
  })

  it('um bloco desligado separa ou some, e fichas separadas por um cartão formam grades diferentes', () => {
    const escolhas = resolverDisposicao([{ id: 'saldo', ligado: true }, { id: 'atencao', ligado: true }, { id: 'fatura', ligado: true }, { id: 'falta-pagar', ligado: false }], 'adulto')
    const pecas = pecasDaHome(escolhas)
    expect(pecas[0]).toEqual({ tipo: 'fichas', ids: ['saldo'] })
    expect(pecas[1]).toEqual({ tipo: 'cartao', id: 'atencao' })
    expect(pecas[2]).toEqual({ tipo: 'fichas', ids: ['fatura', 'investimentos', 'falta-projetos'] })
  })

  it('tudo desligado, nada desenhado', () => {
    expect(pecasDaHome(disposicaoPadrao('adulto').map((e) => ({ ...e, ligado: false })))).toEqual([])
  })
})
