import { describe, expect, it } from 'vitest'
import { casaDaFamilia, casaDoEspaco, espacoValido, temVariosEspacos, type CasaVisivel } from './espaco'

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
