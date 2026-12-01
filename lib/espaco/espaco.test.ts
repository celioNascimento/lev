import { describe, expect, it } from 'vitest'
import { casaDaFamilia, casaDoEspaco, casaIdsDoEspaco, espacoValido, temVariosEspacos, type CasaVisivel } from './espaco'

const familia: CasaVisivel = { id: 'casa-familia', tipo: 'familia' }
const pessoal: CasaVisivel = { id: 'casa-pessoal', tipo: 'pessoal' }

describe('espacoValido', () => {
  it('aceita os três espaços e usa a família para qualquer outra coisa', () => {
    expect(espacoValido('tudo')).toBe('tudo')
    expect(espacoValido('meu')).toBe('meu')
    expect(espacoValido('familia')).toBe('familia')
    for (const ruim of [undefined, null, '', 'pessoal', 'FAMILIA', 42, {}]) expect(espacoValido(ruim)).toBe('familia')
  })
})

describe('temVariosEspacos', () => {
  it('só é verdade com família e pessoal juntas', () => {
    expect(temVariosEspacos([familia])).toBe(false)
    expect(temVariosEspacos([pessoal])).toBe(false)
    expect(temVariosEspacos([])).toBe(false)
    expect(temVariosEspacos([familia, pessoal])).toBe(true)
  })
})

describe('casaDoEspaco', () => {
  it('com uma casa só, é ela, qualquer que seja o espaço (como funciona hoje)', () => {
    for (const e of ['tudo', 'meu', 'familia'] as const) expect(casaDoEspaco([familia], e)).toBe('casa-familia')
  })
  it('com família e pessoal, cada espaço aponta para a sua casa', () => {
    expect(casaDoEspaco([familia, pessoal], 'familia')).toBe('casa-familia')
    expect(casaDoEspaco([pessoal, familia], 'meu')).toBe('casa-pessoal')
  })
  it('em "Tudo" não escolhe casa nenhuma (não grava em lugar errado)', () => {
    expect(casaDoEspaco([familia, pessoal], 'tudo')).toBeNull()
  })
  it('sem casa, ou com casa repetida, não escolhe', () => {
    expect(casaDoEspaco([], 'familia')).toBeNull()
    expect(casaDoEspaco([familia, { id: 'outra', tipo: 'familia' }], 'familia')).toBeNull()
    expect(casaDoEspaco([familia, { id: 'a', tipo: 'familia' }, pessoal], 'meu')).toBe('casa-pessoal')
  })
})

describe('casaDaFamilia', () => {
  it('ignora as casas pessoais, mesmo as de outras pessoas', () => {
    expect(casaDaFamilia([pessoal, familia, { id: 'de-outro', tipo: 'pessoal' }])).toBe('casa-familia')
  })
  it('sem família única, não escolhe', () => {
    expect(casaDaFamilia([pessoal])).toBeNull()
    expect(casaDaFamilia([familia, { id: 'f2', tipo: 'familia' }])).toBeNull()
  })
})

describe('casaIdsDoEspaco (o que as leituras mostram)', () => {
  const outraPessoal: CasaVisivel = { id: 'outra-pessoal', tipo: 'pessoal' }
  it('com uma casa só, ou em "Tudo", não filtra (null)', () => {
    expect(casaIdsDoEspaco([familia], 'meu')).toBeNull()
    expect(casaIdsDoEspaco([familia, pessoal], 'tudo')).toBeNull()
  })
  it('Meu mostra só a pessoal e Família só a família', () => {
    expect(casaIdsDoEspaco([familia, pessoal], 'meu')).toEqual(['casa-pessoal'])
    expect(casaIdsDoEspaco([familia, pessoal], 'familia')).toEqual(['casa-familia'])
  })
  it('sem casa do tipo pedido, devolve lista vazia (não mostra nada em vez de mostrar o espaço errado)', () => {
    expect(casaIdsDoEspaco([familia, { id: 'f2', tipo: 'familia' }], 'meu')).toEqual([])
    expect(casaIdsDoEspaco([familia, pessoal, outraPessoal], 'meu')).toEqual(['casa-pessoal', 'outra-pessoal'])
  })
})
