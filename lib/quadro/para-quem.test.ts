import { describe, expect, it } from 'vitest'
import type { Membro } from './agenda'
import {
  ERRO_PARA_QUEM,
  ERRO_PARA_QUEM_FIXO,
  aplicarParaQuem,
  convidadosDoParaQuem,
  criadorEhConvidado,
  ehDoMeuInteresse,
  ehParaOutro,
  soOsMeus,
  validarParaQuem,
  validarParaQuemNaEdicao,
} from './para-quem'

const CELIO = 'user-celio'
const GISELLE = 'user-giselle'
const FILHO = 'user-filho'
const TABLET = 'user-tablet'
const membros: Membro[] = [
  { userId: CELIO, nome: 'Célio', papel: 'adulto' },
  { userId: GISELLE, nome: 'Giselle', papel: 'adulto' },
  { userId: FILHO, nome: 'Filho', papel: 'filho' },
  { userId: TABLET, nome: 'Tablet', papel: 'quadro' },
]

describe('validarParaQuem', () => {
  it('vazio vira "sem para quem" (comportamento de hoje)', () => {
    for (const v of [undefined, null, '', '   ']) expect(validarParaQuem(v, membros)).toEqual({ ok: true, valor: null })
  })
  it('aceita qualquer adulto da casa, não só a Giselle', () => {
    expect(validarParaQuem(GISELLE, membros)).toEqual({ ok: true, valor: GISELLE })
    expect(validarParaQuem(CELIO, membros)).toEqual({ ok: true, valor: CELIO })
    expect(validarParaQuem(` ${GISELLE} `, membros)).toEqual({ ok: true, valor: GISELLE })
  })
  it('recusa filho, tablet, quem não é da casa e valor que não é texto', () => {
    for (const v of [FILHO, TABLET, 'user-de-fora', 42, {}, [GISELLE], true]) expect(validarParaQuem(v, membros)).toEqual({ ok: false, erro: ERRO_PARA_QUEM })
  })
  it('papel desconhecido conta como menor (falha fechada)', () => {
    const estranho = [{ userId: 'x', nome: null, papel: 'admin' as unknown as Membro['papel'] }]
    expect(validarParaQuem('x', estranho).ok).toBe(false)
  })
  it('casa sem membros recusa', () => {
    expect(validarParaQuem(GISELLE, []).ok).toBe(false)
  })
})

describe('ehParaOutro', () => {
  it('só é "para outro" quando há paraQuem diferente de quem criou', () => {
    expect(ehParaOutro(GISELLE, CELIO)).toBe(true)
    expect(ehParaOutro(GISELLE, GISELLE)).toBe(false)
    expect(ehParaOutro(null, CELIO)).toBe(false)
    expect(ehParaOutro(undefined, CELIO)).toBe(false)
    expect(ehParaOutro('', CELIO)).toBe(false)
  })
  it('criador desconhecido: o paraQuem ainda é outro', () => {
    expect(ehParaOutro(GISELLE, null)).toBe(true)
  })
})

describe('aplicarParaQuem', () => {
  const base = { soAdultos: false, paraTodos: true, titulo: 'Dentista' }
  it('para outro adulto: vira "só adultos" e deixa de ser "para todos"', () => {
    expect(aplicarParaQuem(base, GISELLE, CELIO)).toEqual({ soAdultos: true, paraTodos: false, titulo: 'Dentista' })
  })
  it('sem paraQuem ou para si mesmo: nada muda', () => {
    expect(aplicarParaQuem(base, null, CELIO)).toBe(base)
    expect(aplicarParaQuem(base, CELIO, CELIO)).toBe(base)
  })
  it('não altera o objeto original', () => {
    const copia = { ...base }
    aplicarParaQuem(base, GISELLE, CELIO)
    expect(base).toEqual(copia)
  })
})

describe('convidadosDoParaQuem', () => {
  it('só o paraQuem, sem o criador', () => {
    expect(convidadosDoParaQuem(GISELLE, CELIO)).toEqual([GISELLE])
  })
  it('nulo = escolher os convidados como hoje', () => {
    expect(convidadosDoParaQuem(null, CELIO)).toBeNull()
    expect(convidadosDoParaQuem(CELIO, CELIO)).toBeNull()
  })
})

describe('criadorEhConvidado', () => {
  it('com paraQuem outro adulto, o criador fica fora (sem botões nem lembretes)', () => {
    expect(criadorEhConvidado(GISELLE, CELIO)).toBe(false)
  })
  it('sem paraQuem ou para si mesmo, "quem criou também responde" continua valendo', () => {
    expect(criadorEhConvidado(null, CELIO)).toBe(true)
    expect(criadorEhConvidado(CELIO, CELIO)).toBe(true)
  })
})

describe('validarParaQuemNaEdicao', () => {
  it('não enviar nada, ou enviar o mesmo valor, passa', () => {
    expect(validarParaQuemNaEdicao(GISELLE, undefined)).toEqual({ ok: true })
    expect(validarParaQuemNaEdicao(GISELLE, GISELLE)).toEqual({ ok: true })
    expect(validarParaQuemNaEdicao(null, null)).toEqual({ ok: true })
    expect(validarParaQuemNaEdicao(null, '  ')).toEqual({ ok: true })
  })
  it('trocar, tirar ou incluir depois é recusado', () => {
    for (const [atual, enviado] of [[GISELLE, CELIO], [GISELLE, null], [GISELLE, ''], [null, GISELLE], [GISELLE, 7]] as const) {
      expect(validarParaQuemNaEdicao(atual, enviado)).toEqual({ ok: false, erro: ERRO_PARA_QUEM_FIXO })
    }
  })
})

describe('ehDoMeuInteresse (tela inicial e widget)', () => {
  it('sem paraQuem é de todos que enxergam', () => {
    expect(ehDoMeuInteresse(null, CELIO)).toBe(true)
    expect(ehDoMeuInteresse(undefined, CELIO)).toBe(true)
  })
  it('com paraQuem só é de quem é o paraQuem; quem marcou para outro não vê na home', () => {
    expect(ehDoMeuInteresse(GISELLE, GISELLE)).toBe(true)
    expect(ehDoMeuInteresse(GISELLE, CELIO)).toBe(false)
  })
})

describe('soOsMeus', () => {
  const lista = [{ id: 'a', paraQuem: null }, { id: 'b', paraQuem: GISELLE }, { id: 'c' }, { id: 'd', paraQuem: CELIO }]
  it('quem marcou para a Giselle não fica com o dela; a Giselle fica', () => {
    expect(soOsMeus(lista, CELIO).map((c) => c.id)).toEqual(['a', 'c', 'd'])
    expect(soOsMeus(lista, GISELLE).map((c) => c.id)).toEqual(['a', 'b', 'c'])
  })
  it('não altera a lista recebida', () => {
    const copia = [...lista]
    soOsMeus(lista, CELIO)
    expect(lista).toEqual(copia)
  })
})
