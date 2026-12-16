import { describe, expect, it } from 'vitest'
import type { Membro } from './agenda'
import { podeVerCusto } from './custo'
import {
  ERRO_FILHOS,
  ERRO_FILHOS_DEMAIS,
  ERRO_FILHOS_E_ADULTO,
  adultosQueRecebemAviso,
  aplicarFilhos,
  convidadosDosFilhos,
  criadorResponde,
  opcoesParaQuem,
  podeMexerNoCompromissoDeFilhos,
  quemVeCompromissoDeFilhos,
  rotuloDosFilhos,
  soOQueOMuseVe,
  temFilhos,
  validarFilhos,
  validarFilhosEParaQuem,
  ERRO_FILHOS_FIXO,
  ERRO_FILHOS_MINIMO,
  decidirFilhosNaEdicao,
  diferencaDeFilhos,
  visiveisParaMim,
  visivelAoMuse,
} from './filhos-compromisso'

const CELIO = 'user-celio'
const GISELLE = 'user-giselle'
const MIGUEL = 'user-miguel'
const DAVI = 'user-davi'
const TABLET = 'user-tablet'
const membros: Membro[] = [
  { userId: CELIO, nome: 'Célio', papel: 'adulto' },
  { userId: GISELLE, nome: 'Giselle', papel: 'adulto' },
  { userId: MIGUEL, nome: 'Miguel', papel: 'filho' },
  { userId: DAVI, nome: 'Davi', papel: 'filho' },
  { userId: TABLET, nome: 'Tablet', papel: 'quadro' },
]

describe('validarFilhos', () => {
  it('vazio vira "sem filhos" (comportamento de hoje)', () => {
    for (const v of [undefined, null, [], [''], ['   ']]) expect(validarFilhos(v, membros)).toEqual({ ok: true, valor: [] })
  })
  it('aceita um ou vários filhos, mantém a ordem e conta repetido uma vez só', () => {
    expect(validarFilhos([MIGUEL], membros)).toEqual({ ok: true, valor: [MIGUEL] })
    expect(validarFilhos([DAVI, MIGUEL], membros)).toEqual({ ok: true, valor: [DAVI, MIGUEL] })
    expect(validarFilhos([MIGUEL, ` ${MIGUEL} `, DAVI], membros)).toEqual({ ok: true, valor: [MIGUEL, DAVI] })
  })
  it('recusa adulto, tablet, quem não é da casa e qualquer item que não é texto', () => {
    for (const v of [[CELIO], [TABLET], ['user-de-fora'], [MIGUEL, GISELLE], [42], [{}], [null]]) expect(validarFilhos(v, membros)).toEqual({ ok: false, erro: ERRO_FILHOS })
  })
  it('recusa o que não é lista', () => {
    for (const v of [MIGUEL, 42, {}, true]) expect(validarFilhos(v, membros)).toEqual({ ok: false, erro: ERRO_FILHOS })
  })
  it('papel desconhecido não conta como filho (falha fechada)', () => {
    const estranho = [{ userId: 'x', nome: null, papel: 'admin' as unknown as Membro['papel'] }]
    expect(validarFilhos(['x'], estranho).ok).toBe(false)
  })
  it('casa sem membros recusa', () => {
    expect(validarFilhos([MIGUEL], []).ok).toBe(false)
  })
  it('recusa mais filhos do que a casa comporta', () => {
    const muitos: Membro[] = Array.from({ length: 10 }, (_, i) => ({ userId: `f${i}`, nome: `F${i}`, papel: 'filho' as const }))
    expect(validarFilhos(muitos.map((m) => m.userId), muitos)).toEqual({ ok: false, erro: ERRO_FILHOS_DEMAIS })
  })
})

describe('adulto ou filhos, não os dois', () => {
  it('recusa filhos junto com um adulto no "para quem"', () => {
    expect(validarFilhosEParaQuem([MIGUEL], GISELLE)).toEqual({ ok: false, erro: ERRO_FILHOS_E_ADULTO })
  })
  it('um só dos dois (ou nenhum) passa', () => {
    expect(validarFilhosEParaQuem([MIGUEL], null)).toEqual({ ok: true })
    expect(validarFilhosEParaQuem([MIGUEL], undefined)).toEqual({ ok: true })
    expect(validarFilhosEParaQuem([MIGUEL], '')).toEqual({ ok: true })
    expect(validarFilhosEParaQuem([], GISELLE)).toEqual({ ok: true })
    expect(validarFilhosEParaQuem([], null)).toEqual({ ok: true })
  })
})

describe('aplicarFilhos e convites', () => {
  const base = { soAdultos: false, paraTodos: true, titulo: 'Dentista' }
  it('com filhos: vira "só adultos", deixa de ser "para todos" e ninguém é convidado nem responde', () => {
    expect(aplicarFilhos(base, [MIGUEL, DAVI])).toEqual({ soAdultos: true, paraTodos: false, titulo: 'Dentista' })
    expect(convidadosDosFilhos([MIGUEL])).toEqual([])
    expect(criadorResponde([MIGUEL])).toBe(false)
  })
  it('sem filhos: nada muda (compromissos antigos intactos)', () => {
    expect(aplicarFilhos(base, [])).toBe(base)
    expect(convidadosDosFilhos([])).toBeNull()
    expect(criadorResponde([])).toBe(true)
    expect(criadorResponde(undefined)).toBe(true)
    expect(criadorResponde(null)).toBe(true)
  })
  it('não altera o objeto original', () => {
    const copia = { ...base }
    aplicarFilhos(base, [MIGUEL])
    expect(base).toEqual(copia)
  })
})

describe('decidirFilhosNaEdicao', () => {
  it('sem nada enviado, mantém os filhos de agora', () => {
    expect(decidirFilhosNaEdicao([MIGUEL], undefined, membros)).toEqual({ ok: true, valor: [MIGUEL] })
    expect(decidirFilhosNaEdicao(undefined, undefined, membros)).toEqual({ ok: true, valor: [] })
  })
  it('pode acrescentar o segundo filho e trocar um por outro', () => {
    expect(decidirFilhosNaEdicao([MIGUEL], [MIGUEL, DAVI], membros)).toEqual({ ok: true, valor: [MIGUEL, DAVI] })
    expect(decidirFilhosNaEdicao([MIGUEL], [DAVI], membros)).toEqual({ ok: true, valor: [DAVI] })
  })
  it('não deixa um compromisso de filhos sem nenhum filho', () => {
    expect(decidirFilhosNaEdicao([MIGUEL], [], membros)).toEqual({ ok: false, erro: ERRO_FILHOS_MINIMO })
    expect(decidirFilhosNaEdicao([MIGUEL], null, membros)).toEqual({ ok: false, erro: ERRO_FILHOS_MINIMO })
  })
  it('compromisso que não é de filhos não vira de filhos (apaga e cria de novo)', () => {
    expect(decidirFilhosNaEdicao([], [MIGUEL], membros)).toEqual({ ok: false, erro: ERRO_FILHOS_FIXO })
    expect(decidirFilhosNaEdicao(undefined, [MIGUEL], membros)).toEqual({ ok: false, erro: ERRO_FILHOS_FIXO })
    expect(decidirFilhosNaEdicao([], [], membros)).toEqual({ ok: true, valor: [] })
  })
  it('lista inválida é recusada', () => {
    expect(decidirFilhosNaEdicao([MIGUEL], [CELIO], membros)).toEqual({ ok: false, erro: ERRO_FILHOS })
  })
})

describe('diferencaDeFilhos', () => {
  it('quem entra e quem sai', () => {
    expect(diferencaDeFilhos([MIGUEL], [MIGUEL, DAVI])).toEqual({ adicionar: [DAVI], remover: [] })
    expect(diferencaDeFilhos([MIGUEL, DAVI], [DAVI])).toEqual({ adicionar: [], remover: [MIGUEL] })
    expect(diferencaDeFilhos([MIGUEL], [MIGUEL])).toEqual({ adicionar: [], remover: [] })
  })
})

describe('quem vê', () => {
  const dosDois = { filhos: [MIGUEL, DAVI] }
  const soMiguel = { filhos: [MIGUEL] }
  const ninguemLiberado = new Set<string>()
  const miguelLiberado = new Set([MIGUEL])

  it('compromisso sem filhos não é desta regra (nulo)', () => {
    for (const c of [{}, { filhos: [] }, { filhos: null }, { filhos: undefined }]) expect(quemVeCompromissoDeFilhos(c, { userId: CELIO, papel: 'adulto' }, ninguemLiberado)).toBeNull()
  })
  it('os dois adultos veem, com ou sem liberação', () => {
    for (const u of [CELIO, GISELLE]) expect(quemVeCompromissoDeFilhos(dosDois, { userId: u, papel: 'adulto' }, ninguemLiberado)).toBe(true)
  })
  it('filho sem liberação não vê nada, nem o próprio', () => {
    expect(quemVeCompromissoDeFilhos(soMiguel, { userId: MIGUEL, papel: 'filho' }, ninguemLiberado)).toBe(false)
  })
  it('filho liberado vê só os compromissos em que está', () => {
    expect(quemVeCompromissoDeFilhos(soMiguel, { userId: MIGUEL, papel: 'filho' }, miguelLiberado)).toBe(true)
    expect(quemVeCompromissoDeFilhos(dosDois, { userId: MIGUEL, papel: 'filho' }, miguelLiberado)).toBe(true)
    expect(quemVeCompromissoDeFilhos({ filhos: [DAVI] }, { userId: MIGUEL, papel: 'filho' }, miguelLiberado)).toBe(false)
  })
  it('a liberação de um irmão não vale para o outro', () => {
    expect(quemVeCompromissoDeFilhos(dosDois, { userId: DAVI, papel: 'filho' }, miguelLiberado)).toBe(false)
  })
  it('tablet e papel desconhecido nunca veem', () => {
    expect(quemVeCompromissoDeFilhos(soMiguel, { userId: TABLET, papel: 'quadro' }, new Set([TABLET, MIGUEL]))).toBe(false)
    expect(quemVeCompromissoDeFilhos(soMiguel, { userId: 'x', papel: 'admin' }, new Set(['x', MIGUEL]))).toBe(false)
  })

  const agenda = [
    { id: 'a', filhos: [MIGUEL] },
    { id: 'b', filhos: [DAVI] },
    { id: 'c', filhos: [MIGUEL, DAVI] },
    { id: 'd' },
    { id: 'e', filhos: [] },
  ]
  it('visiveisParaMim: adulto vê tudo; filho liberado vê os dele e os sem filhos; sem liberação só os sem filhos', () => {
    expect(visiveisParaMim(agenda, { userId: CELIO, papel: 'adulto' }, ninguemLiberado).map((c) => c.id)).toEqual(['a', 'b', 'c', 'd', 'e'])
    expect(visiveisParaMim(agenda, { userId: MIGUEL, papel: 'filho' }, miguelLiberado).map((c) => c.id)).toEqual(['a', 'c', 'd', 'e'])
    expect(visiveisParaMim(agenda, { userId: MIGUEL, papel: 'filho' }, ninguemLiberado).map((c) => c.id)).toEqual(['d', 'e'])
    expect(visiveisParaMim(agenda, { userId: TABLET, papel: 'quadro' }, ninguemLiberado).map((c) => c.id)).toEqual(['d', 'e'])
  })
})

describe('quem mexe e quem vê custo', () => {
  it('só adulto cria, edita e apaga; o filho (mesmo liberado) não', () => {
    expect(podeMexerNoCompromissoDeFilhos('adulto')).toBe(true)
    for (const p of ['filho', 'quadro', 'admin']) expect(podeMexerNoCompromissoDeFilhos(p)).toBe(false)
  })
  it('custo continua só de adulto (filho nunca vê)', () => {
    expect(podeVerCusto('adulto')).toBe(true)
    expect(podeVerCusto('filho')).toBe(false)
    expect(podeVerCusto('quadro')).toBe(false)
  })
})

describe('avisos e Muse', () => {
  it('os avisos vão para os dois adultos; filhos e tablet ficam de fora', () => {
    expect(adultosQueRecebemAviso(membros)).toEqual([CELIO, GISELLE])
    expect(adultosQueRecebemAviso([])).toEqual([])
  })
  it('o Muse não vê compromisso de filhos, mas vê os outros', () => {
    expect(visivelAoMuse({ filhos: [MIGUEL] })).toBe(false)
    expect(visivelAoMuse({ filhos: [] })).toBe(true)
    expect(visivelAoMuse({})).toBe(true)
    expect(soOQueOMuseVe([{ id: 'a', filhos: [MIGUEL] }, { id: 'b' }, { id: 'c', filhos: [] }]).map((c) => c.id)).toEqual(['b', 'c'])
  })
  it('temFilhos', () => {
    expect(temFilhos({ filhos: [MIGUEL] })).toBe(true)
    expect(temFilhos({ filhos: [] })).toBe(false)
    expect(temFilhos({})).toBe(false)
  })
})

describe('opcoesParaQuem', () => {
  it('adultos primeiro, depois os filhos (inclusive dormentes); sem tablet', () => {
    expect(opcoesParaQuem(membros, new Set([DAVI]))).toEqual([
      { id: CELIO, nome: 'Célio', tipo: 'adulto', dormente: false },
      { id: GISELLE, nome: 'Giselle', tipo: 'adulto', dormente: false },
      { id: DAVI, nome: 'Davi', tipo: 'filho', dormente: true },
      { id: MIGUEL, nome: 'Miguel', tipo: 'filho', dormente: false },
    ])
  })
  it('nome em branco vira "Alguém da família"', () => {
    expect(opcoesParaQuem([{ userId: 'x', nome: '  ', papel: 'filho' }])[0].nome).toBe('Alguém da família')
  })
})

describe('rotuloDosFilhos', () => {
  it('um, dois e três nomes', () => {
    expect(rotuloDosFilhos([MIGUEL], membros)).toBe('Miguel')
    expect(rotuloDosFilhos([MIGUEL, DAVI], membros)).toBe('Miguel e Davi')
    const tres: Membro[] = [...membros, { userId: 'ana', nome: 'Ana', papel: 'filho' }]
    expect(rotuloDosFilhos([MIGUEL, DAVI, 'ana'], tres)).toBe('Miguel, Davi e Ana')
  })
  it('filho que saiu da casa (ou virou outro papel) some do rótulo; sem ninguém vira "Filhos"', () => {
    expect(rotuloDosFilhos([MIGUEL, 'saiu'], membros)).toBe('Miguel')
    expect(rotuloDosFilhos([CELIO], membros)).toBe('Filhos')
    expect(rotuloDosFilhos([], membros)).toBe('Filhos')
  })
})
