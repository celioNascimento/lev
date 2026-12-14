import { describe, expect, it } from 'vitest'
import { alternarBloco, CATALOGO, defDoBloco, disposicaoPadrao, moverBloco, pecasDaHome, resolverDisposicao, validarDisposicao } from './blocos'

describe('disposicaoPadrao', () => {
  it('adulto vê todos os blocos na ordem do catálogo; os de módulos vêm desligados', () => {
    expect(disposicaoPadrao('adulto')).toEqual(CATALOGO.map((b) => ({ id: b.id, ligado: b.padraoLigado })))
    const modulos = disposicaoPadrao('adulto').filter((e) => ['lista-de-compras', 'veiculos', 'cofre', 'proximo-compromisso'].includes(e.id))
    expect(modulos).toEqual([{ id: 'lista-de-compras', ligado: false }, { id: 'veiculos', ligado: false }, { id: 'cofre', ligado: false }, { id: 'proximo-compromisso', ligado: false }])
  })

  it('filho e tablet têm os próximos dias e a lista de compras (esta desligada), sem veículos nem finanças', () => {
    for (const papel of ['filho', 'quadro'] as const) expect(disposicaoPadrao(papel)).toEqual([{ id: 'proximos-dias', ligado: true }, { id: 'lista-de-compras', ligado: false }, { id: 'proximo-compromisso', ligado: false }])
  })

  it('o catálogo não repete ids', () => {
    expect(new Set(CATALOGO.map((b) => b.id)).size).toBe(CATALOGO.length)
  })
})

describe('resolverDisposicao', () => {
  it('sem nada salvo (ou lixo), devolve o padrão', () => {
    for (const salvo of [undefined, null, 'x', 7, {}, []]) expect(resolverDisposicao(salvo, 'adulto')).toEqual(disposicaoPadrao('adulto'))
  })

  it('respeita a ordem e o liga/desliga salvos e põe os blocos novos no fim, como no padrão', () => {
    const r = resolverDisposicao([{ id: 'saldo', ligado: false }, { id: 'proximos-dias', ligado: true }], 'adulto')
    expect(r.slice(0, 2)).toEqual([{ id: 'saldo', ligado: false }, { id: 'proximos-dias', ligado: true }])
    expect(r).toHaveLength(CATALOGO.length)
    expect(r.slice(2).every((e) => e.ligado === defDoBloco(e.id)?.padraoLigado)).toBe(true)
  })

  it('ignora bloco que não existe, repetido, de outro papel ou mal formado', () => {
    const r = resolverDisposicao([{ id: 'inexistente', ligado: true }, { id: 'proximos-dias', ligado: false }, { id: 'proximos-dias', ligado: true }, null, 3, { ligado: true }, { id: 'saldo', ligado: true }], 'filho')
    expect(r).toEqual([{ id: 'proximos-dias', ligado: false }, { id: 'lista-de-compras', ligado: false }, { id: 'proximo-compromisso', ligado: false }])
  })

  it('"ligado" que não é false conta como ligado', () => {
    expect(resolverDisposicao([{ id: 'proximos-dias' }], 'filho')).toEqual([{ id: 'proximos-dias', ligado: true }, { id: 'lista-de-compras', ligado: false }, { id: 'proximo-compromisso', ligado: false }])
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

describe('bloco "Como está o mês"', () => {
  it('é o primeiro do catálogo, vem desligado e só os adultos o têm (dinheiro)', () => {
    expect(CATALOGO[0].id).toBe('como-esta-o-mes')
    expect(disposicaoPadrao('adulto')[0]).toEqual({ id: 'como-esta-o-mes', ligado: false })
    for (const papel of ['filho', 'quadro'] as const) expect(disposicaoPadrao(papel).some((e) => e.id === 'como-esta-o-mes')).toBe(false)
  })

  it('quem já personalizou a tela recebe o bloco novo no fim da lista, desligado', () => {
    const antes = [{ id: 'proximos-dias', ligado: true }, { id: 'saldo', ligado: false }]
    const r = resolverDisposicao(antes, 'adulto')
    expect(r.slice(0, 2)).toEqual([{ id: 'proximos-dias', ligado: true }, { id: 'saldo', ligado: false }])
    expect(r.at(-1)?.id === 'como-esta-o-mes' || r.some((e) => e.id === 'como-esta-o-mes' && !e.ligado)).toBe(true)
    expect(r.find((e) => e.id === 'como-esta-o-mes')?.ligado).toBe(false)
  })
})

describe('alternarBloco e moverBloco', () => {
  const base = disposicaoPadrao('adulto')

  it('alterna só o bloco pedido e não muda a lista original', () => {
    const r = alternarBloco(base, 'fatura')
    expect(r.find((e) => e.id === 'fatura')?.ligado).toBe(false)
    expect(r.filter((e) => !e.ligado)).toHaveLength(base.filter((e) => !e.ligado).length + 1)
    expect(base.find((e) => e.id === 'fatura')?.ligado).toBe(true)
  })

  it('sobe e desce trocando com o vizinho', () => {
    expect(moverBloco(base, 'proximos-dias', -1).map((e) => e.id).slice(0, 2)).toEqual(['proximos-dias', 'como-esta-o-mes'])
    expect(moverBloco(base, 'como-esta-o-mes', 1).map((e) => e.id).slice(0, 2)).toEqual(['proximos-dias', 'como-esta-o-mes'])
  })

  it('no começo não sobe e no fim não desce', () => {
    expect(moverBloco(base, 'como-esta-o-mes', -1)).toEqual(base)
    expect(moverBloco(base, base[base.length - 1].id, 1)).toEqual(base)
    expect(moverBloco(base, 'como-esta-o-mes', 1)).not.toBe(base)
  })
})

describe('pecasDaHome', () => {
  it('no padrão: próximos dias, as fichas juntas e os projetos ativos', () => {
    expect(pecasDaHome(disposicaoPadrao('adulto'))).toEqual([
      { tipo: 'cartao', id: 'proximos-dias' },
      { tipo: 'fichas', ids: ['saldo', 'fatura', 'falta-pagar', 'investimentos', 'falta-projetos'] },
      { tipo: 'cartao', id: 'projetos-ativos' },
    ])
  })

  it('a pessoa que quer "falta pagar" no topo e os próximos dias abaixo', () => {
    const escolhas = resolverDisposicao([{ id: 'falta-pagar', ligado: true }, { id: 'proximos-dias', ligado: true }], 'adulto')
    expect(pecasDaHome(escolhas).slice(0, 2)).toEqual([{ tipo: 'fichas', ids: ['falta-pagar'] }, { tipo: 'cartao', id: 'proximos-dias' }])
  })

  it('um bloco desligado separa ou some, e fichas separadas por um cartão formam grades diferentes', () => {
    const escolhas = resolverDisposicao([{ id: 'saldo', ligado: true }, { id: 'proximos-dias', ligado: true }, { id: 'fatura', ligado: true }, { id: 'falta-pagar', ligado: false }], 'adulto')
    const pecas = pecasDaHome(escolhas)
    expect(pecas[0]).toEqual({ tipo: 'fichas', ids: ['saldo'] })
    expect(pecas[1]).toEqual({ tipo: 'cartao', id: 'proximos-dias' })
    expect(pecas[2]).toEqual({ tipo: 'fichas', ids: ['fatura', 'investimentos', 'falta-projetos'] })
  })

  it('tudo desligado, nada desenhado', () => {
    expect(pecasDaHome(disposicaoPadrao('adulto').map((e) => ({ ...e, ligado: false })))).toEqual([])
  })
})

describe('blocos de módulos', () => {
  it('ligar a lista de compras e os veículos os põe na tela, cada um em seu cartão, na ordem escolhida', () => {
    const escolhas = resolverDisposicao([{ id: 'veiculos', ligado: true }, { id: 'lista-de-compras', ligado: true }], 'adulto')
    expect(pecasDaHome(escolhas).slice(0, 2)).toEqual([{ tipo: 'cartao', id: 'veiculos' }, { tipo: 'cartao', id: 'lista-de-compras' }])
  })

  it('desligados, não aparecem na tela de quem nunca personalizou', () => {
    const ids = pecasDaHome(disposicaoPadrao('adulto')).flatMap((p) => (p.tipo === 'cartao' ? [p.id] : []))
    expect(ids).not.toContain('veiculos')
    expect(ids).not.toContain('lista-de-compras')
  })

  it('filho pode ter a lista de compras, mas não veículos', () => {
    expect(validarDisposicao([{ id: 'lista-de-compras', ligado: true }], 'filho').ok).toBe(true)
    expect(validarDisposicao([{ id: 'veiculos', ligado: true }], 'filho').ok).toBe(false)
    expect(validarDisposicao([{ id: 'cofre', ligado: true }], 'filho').ok).toBe(false)
    expect(validarDisposicao([{ id: 'cofre', ligado: true }], 'quadro').ok).toBe(false)
  })
})

describe('bloco Atenção do mês', () => {
  it('só adulto, desligado de início e no fim do catálogo (quem já organizou a tela o recebe no fim, desligado)', () => {
    const def = CATALOGO.find((b) => b.id === 'atencao-do-mes')
    expect(def).toMatchObject({ forma: 'cartao', padraoLigado: false, papeis: ['adulto'] })
    expect(disposicaoPadrao('adulto').at(-1)).toEqual({ id: 'atencao-do-mes', ligado: false })
    expect(disposicaoPadrao('filho').map((e) => e.id)).not.toContain('atencao-do-mes')
    expect(resolverDisposicao([{ id: 'saldo', ligado: true }], 'adulto').at(-1)).toEqual({ id: 'atencao-do-mes', ligado: false })
    expect(validarDisposicao([{ id: 'atencao-do-mes', ligado: true }], 'filho').ok).toBe(false)
  })
})
