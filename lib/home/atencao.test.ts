import { describe, expect, it } from 'vitest'
import { agruparAtencao, descreverFaixa, ehUrgente, ordenarPorUrgencia, rotuloDoDiaAtencao, separarUrgencia, type ItemAtencao } from './atencao'

const HOJE = '2026-12-04' // sexta

const item = (o: Partial<ItemAtencao> & { id: string }): ItemAtencao => ({
  fonte: 'conta',
  titulo: o.id,
  detalhe: '',
  dia: HOJE,
  hora: null,
  dependeDela: false,
  agora: false,
  href: '/x',
  icone: 'contas',
  ...o,
})

describe('ordenarPorUrgencia', () => {
  it('atrasado antes de hoje, hoje antes de amanhã', () => {
    const r = ordenarPorUrgencia([item({ id: 'c', dia: '2026-12-05' }), item({ id: 'a', dia: '2026-12-02' }), item({ id: 'b' })])
    expect(r.map((i) => i.id)).toEqual(['a', 'b', 'c'])
  })

  it('no mesmo dia, o que depende da pessoa vem primeiro e depois a hora', () => {
    const r = ordenarPorUrgencia([
      item({ id: 'consulta', hora: '09:00' }),
      item({ id: 'convite', dependeDela: true, hora: '18:00' }),
      item({ id: 'sem-hora' }),
      item({ id: 'cedo', hora: '08:00' }),
    ])
    expect(r.map((i) => i.id)).toEqual(['convite', 'cedo', 'consulta', 'sem-hora'])
  })

  it('não muda a lista de entrada e desempata por título e id', () => {
    const entrada = [item({ id: 'b', titulo: 'Água' }), item({ id: 'a', titulo: 'Água' })]
    const r = ordenarPorUrgencia(entrada)
    expect(r.map((i) => i.id)).toEqual(['a', 'b'])
    expect(entrada.map((i) => i.id)).toEqual(['b', 'a'])
  })
})

describe('agruparAtencao', () => {
  it('põe o atrasado e o de hoje em "Hoje" e o resto em "Esta semana"', () => {
    const r = agruparAtencao([item({ id: 'a', dia: '2026-12-01' }), item({ id: 'b' }), item({ id: 'c', dia: '2026-12-08' })], HOJE)
    expect(r.secoes.map((s) => [s.titulo, s.itens.length])).toEqual([['Hoje', 2], ['Esta semana', 1]])
    expect(r.total).toBe(3)
    expect(r.escondidos).toBe(0)
  })

  it('deixa de fora o que passa de 7 dias e não mostra card vazio', () => {
    const r = agruparAtencao([item({ id: 'longe', dia: '2026-12-12' }), item({ id: 'limite', dia: '2026-12-11' })], HOJE)
    expect(r.secoes.map((s) => s.titulo)).toEqual(['Esta semana'])
    expect(r.total).toBe(1)
  })

  it('respeita o limite pela urgência e conta os escondidos', () => {
    const itens = [item({ id: 'z', dia: '2026-12-09' }), item({ id: 'a', dia: '2026-12-02' }), item({ id: 'b' }), item({ id: 'c', dia: '2026-12-05' })]
    const r = agruparAtencao(itens, HOJE, 2)
    expect(r.secoes.flatMap((s) => s.itens.map((i) => i.rotulo))).toEqual(['a', 'b'])
    expect(r.escondidos).toBe(2)
  })

  it('o dia vai em `quando` (linha de baixo), não em `valor` (coluna à direita)', () => {
    const [linha] = agruparAtencao([item({ id: 'a', dia: '2026-12-06', hora: '08:00' })], HOJE).secoes[0].itens
    expect(linha.quando).toBe(rotuloDoDiaAtencao('2026-12-06', '08:00', HOJE))
    expect(linha).not.toHaveProperty('valor')
  })

  it('sem nada, devolve zero cards', () => {
    expect(agruparAtencao([], HOJE)).toEqual({ secoes: [], total: 0, escondidos: 0 })
  })

  it('marca o atrasado como ruim, o de hoje como atenção e põe ponto no que depende da pessoa', () => {
    const r = agruparAtencao([item({ id: 'a', dia: '2026-12-01', dependeDela: true }), item({ id: 'b', dependeDela: true }), item({ id: 'c', dia: '2026-12-06', dependeDela: true })], HOJE)
    const [atrasado, hoje] = r.secoes[0].itens
    expect([atrasado.tom, atrasado.ponto, hoje.tom, hoje.ponto]).toEqual(['ruim', true, 'atencao', true])
    expect(r.secoes[1].itens[0]).toMatchObject({ tom: undefined, ponto: false })
  })
})

describe('rotuloDoDiaAtencao', () => {
  it.each([
    ['2026-12-02', null, 'Atrasado 2 dias'],
    ['2026-12-03', null, 'Atrasado 1 dia'],
    [HOJE, '14:30', 'Hoje 14:30'],
    ['2026-12-05', null, 'Amanhã'],
    ['2026-12-09', '08:00', 'Qua 09/12 08:00'],
  ])('%s %s → %s', (dia, hora, esperado) => {
    expect(rotuloDoDiaAtencao(dia, hora, HOJE)).toBe(esperado)
  })
})

describe('urgência (a faixa do topo) e próximos dias (o bloco)', () => {
  const itens = [
    item({ id: 'atrasada', dia: '2026-12-01' }),
    item({ id: 'hoje' }),
    item({ id: 'convite', dia: '2026-12-08', agora: true, dependeDela: true }),
    item({ id: 'consulta', dia: '2026-12-05' }),
    item({ id: 'conta-em-breve', dia: '2026-12-07', dependeDela: true }),
    item({ id: 'longe', dia: '2026-12-30', agora: true }),
  ]

  it('urgente é atrasado, de hoje ou o que pede resposta agora; o resto vai para os próximos dias', () => {
    const { urgentes, proximos } = separarUrgencia(itens, HOJE)
    expect(urgentes.map((i) => i.id)).toEqual(['atrasada', 'hoje', 'convite'])
    expect(proximos.map((i) => i.id)).toEqual(['consulta', 'conta-em-breve'])
  })

  it('o que depende da pessoa mas não pede resposta agora (conta em breve) não vira notificação', () => {
    expect(ehUrgente(item({ id: 'x', dia: '2026-12-07', dependeDela: true }), HOJE)).toBe(false)
  })

  it('nada fora do horizonte, nem urgente', () => {
    const { urgentes, proximos } = separarUrgencia(itens, HOJE)
    expect([...urgentes, ...proximos].some((i) => i.id === 'longe')).toBe(false)
  })

  it('a faixa conta por tipo e some sem urgência', () => {
    expect(descreverFaixa(separarUrgencia(itens, HOJE).urgentes, HOJE)).toEqual({ titulo: '3 coisas pedem atenção', detalhe: '1 atrasada · 1 para hoje · 1 para responder' })
    expect(descreverFaixa([item({ id: 'a', dia: '2026-12-02' }), item({ id: 'b', dia: '2026-12-01' })], HOJE)).toEqual({ titulo: '2 coisas pedem atenção', detalhe: '2 atrasadas' })
    expect(descreverFaixa([item({ id: 'a' })], HOJE)).toEqual({ titulo: '1 coisa pede atenção', detalhe: '1 para hoje' })
    expect(descreverFaixa([], HOJE)).toBeNull()
  })

  it('o item que pede resposta com data futura leva o ponto e fica no card "Para responder"', () => {
    const r = agruparAtencao([item({ id: 'convite', dia: '2026-12-08', agora: true, dependeDela: true })], HOJE, Infinity, 'Para responder')
    expect(r.secoes.map((s) => s.titulo)).toEqual(['Para responder'])
    expect(r.secoes[0].itens[0].ponto).toBe(true)
  })
})

describe('item sem dia (lançamentos repetidos)', () => {
  const aviso = item({ id: 'conciliacao:pares', fonte: 'conciliacao', semDia: true, dia: '2026-12-05', dependeDela: true, agora: true })

  it('nunca é urgente, mesmo com "agora" e depende da pessoa', () => {
    expect(ehUrgente(aviso, HOJE)).toBe(false)
    const { urgentes, proximos } = separarUrgencia([aviso], HOJE)
    expect(urgentes).toEqual([])
    expect(proximos).toEqual([aviso])
  })

  it('aparece na lista com o rótulo "Confira", sem tom e sem ponto', () => {
    const { secoes } = agruparAtencao([aviso], HOJE)
    const linha = secoes.flatMap((s) => s.itens)[0]
    expect(linha.quando).toBe('Confira')
    expect(linha.tom).toBeUndefined()
    expect(linha.ponto).toBe(false)
  })
})
