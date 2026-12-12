import { describe, expect, it } from 'vitest'
import {
  ERRO_CHAVE_LIMITE,
  ERRO_CHAVE_NOME,
  INICIO_DA_CHAVE,
  LIMITE_DE_CHAVES_ATIVAS,
  chaveDeTeste,
  chaveDoCabecalho,
  contarAtivas,
  estadoDaChave,
  expiracaoDaChave,
  formatoDeChaveValido,
  gerarChave,
  hashConfere,
  hashDaChave,
  podeCriarChave,
  podeGerirChaves,
  precisaGravarUso,
  validarNomeDaChave,
} from './chave'

const AGORA = new Date('2026-12-12T12:00:00Z')
const bytes = (n: number) => new Uint8Array(32).fill(n)

describe('gerarChave', () => {
  it('gera a chave com o início fixo, 43 letras de miolo e o hash dela', () => {
    const g = gerarChave(bytes(7))
    expect(g.chave.startsWith(INICIO_DA_CHAVE)).toBe(true)
    expect(g.chave).toHaveLength(INICIO_DA_CHAVE.length + 43)
    expect(formatoDeChaveValido(g.chave)).toBe(true)
    expect(g.hash).toBe(hashDaChave(g.chave))
    expect(g.hash).toMatch(/^[0-9a-f]{64}$/)
  })
  it('o prefixo da lista identifica a chave (início + 6 letras do miolo) e não revela a chave', () => {
    const g = gerarChave(bytes(7))
    expect(g.prefixo).toBe(g.chave.slice(0, INICIO_DA_CHAVE.length + 6))
    expect(g.chave.length).toBeGreaterThan(g.prefixo.length + 30)
    expect(gerarChave(bytes(8)).prefixo).not.toBe(g.prefixo)
  })
  it('bytes diferentes dão chaves diferentes; os mesmos bytes dão a mesma chave', () => {
    expect(gerarChave(bytes(1)).chave).not.toBe(gerarChave(bytes(2)).chave)
    expect(gerarChave(bytes(1)).chave).toBe(gerarChave(bytes(1)).chave)
  })
  it('recusa quantidade errada de bytes', () => {
    expect(() => gerarChave(new Uint8Array(16))).toThrow()
    expect(() => gerarChave(new Uint8Array(33))).toThrow()
  })
})

describe('formato e cabeçalho', () => {
  const { chave } = gerarChave(bytes(3))
  it('só aceita o formato exato', () => {
    expect(formatoDeChaveValido(chave)).toBe(true)
    for (const ruim of [`${chave}x`, chave.slice(1), chave.replace('lev_muse_', 'lev_widget_'), '', null, undefined, 42, `${chave} `]) expect(formatoDeChaveValido(ruim)).toBe(false)
  })
  it('lê a chave do Authorization: Bearer', () => {
    expect(chaveDoCabecalho(`Bearer ${chave}`)).toBe(chave)
    expect(chaveDoCabecalho(`bearer ${chave}`)).toBe(chave)
    expect(chaveDoCabecalho(`  Bearer ${chave}  `)).toBe(chave)
  })
  it('qualquer outra forma vira nulo', () => {
    for (const ruim of [null, undefined, '', chave, `Basic ${chave}`, 'Bearer ', 'Bearer abc', `Bearer ${chave} extra`, `Bearer ${chave}x`]) expect(chaveDoCabecalho(ruim)).toBeNull()
  })
})

describe('hashConfere', () => {
  const g = gerarChave(bytes(9))
  it('confere a chave certa e recusa a errada', () => {
    expect(hashConfere(g.hash, g.chave)).toBe(true)
    expect(hashConfere(g.hash, gerarChave(bytes(10)).chave)).toBe(false)
  })
  it('hash guardado quebrado, vazio ou de outro tamanho nunca confere', () => {
    for (const ruim of ['', 'zz', 'abcd', g.hash.slice(2), `${g.hash}00`]) expect(hashConfere(ruim, g.chave)).toBe(false)
  })
})

describe('validarNomeDaChave', () => {
  it('limpa espaços, quebras de linha e marcas invisíveis', () => {
    expect(validarNomeDaChave('  Muse\n do   Célio​ ')).toEqual({ ok: true, nome: 'Muse do Célio' })
  })
  it('recusa vazio, só espaços, tipo errado e nome com mais de 40 letras', () => {
    for (const ruim of ['', '   ', '\n', null, 5, 'x'.repeat(41)]) expect(validarNomeDaChave(ruim)).toEqual({ ok: false, erro: ERRO_CHAVE_NOME })
    expect(validarNomeDaChave('x'.repeat(40)).ok).toBe(true)
  })
})

describe('validade', () => {
  it('30 dias; no teste, 7', () => {
    expect(expiracaoDaChave(AGORA).toISOString()).toBe('2027-01-11T12:00:00.000Z')
    expect(expiracaoDaChave(AGORA, true).toISOString()).toBe('2026-12-19T12:00:00.000Z')
  })
  it('estado: ativa, expirada (inclusive no instante exato), revogada (vence a validade) e data ilegível', () => {
    expect(estadoDaChave({ expiraEm: '2026-12-13T00:00:00Z', revogadaEm: null }, AGORA)).toBe('ativa')
    expect(estadoDaChave({ expiraEm: '2026-12-12T12:00:00Z', revogadaEm: null }, AGORA)).toBe('expirada')
    expect(estadoDaChave({ expiraEm: '2026-12-01T00:00:00Z', revogadaEm: null }, AGORA)).toBe('expirada')
    expect(estadoDaChave({ expiraEm: '2027-01-01T00:00:00Z', revogadaEm: '2026-12-10T00:00:00Z' }, AGORA)).toBe('revogada')
    expect(estadoDaChave({ expiraEm: 'lixo', revogadaEm: null }, AGORA)).toBe('expirada')
  })
})

describe('limite de chaves ativas', () => {
  const ativa = { expiraEm: '2027-01-01T00:00:00Z', revogadaEm: null }
  const velha = { expiraEm: '2026-11-01T00:00:00Z', revogadaEm: null }
  const revogada = { expiraEm: '2027-01-01T00:00:00Z', revogadaEm: '2026-12-01T00:00:00Z' }
  it('só as ativas contam', () => {
    expect(contarAtivas([ativa, velha, revogada], AGORA)).toBe(1)
  })
  it('com 1 ativa pode criar a segunda; com 2 ativas, não', () => {
    expect(LIMITE_DE_CHAVES_ATIVAS).toBe(2)
    expect(podeCriarChave([ativa, velha, revogada], AGORA)).toEqual({ ok: true })
    expect(podeCriarChave([ativa, ativa], AGORA)).toEqual({ ok: false, erro: ERRO_CHAVE_LIMITE })
  })
  it('revogar uma libera a vaga', () => {
    expect(podeCriarChave([ativa, revogada], AGORA)).toEqual({ ok: true })
  })
})

describe('último uso', () => {
  it('só regrava depois de 10 minutos, ou se nunca foi gravado', () => {
    expect(precisaGravarUso(null, AGORA)).toBe(true)
    expect(precisaGravarUso('2026-12-12T11:55:00Z', AGORA)).toBe(false)
    expect(precisaGravarUso('2026-12-12T11:50:00Z', AGORA)).toBe(true)
    expect(precisaGravarUso('lixo', AGORA)).toBe(true)
  })
})

describe('quem gerencia chaves', () => {
  it('só adulto com segundo fator', () => {
    expect(podeGerirChaves({ papel: 'adulto', nivel: 'aal2' })).toBe(true)
    expect(podeGerirChaves({ papel: 'adulto', nivel: 'aal1' })).toBe(false)
    expect(podeGerirChaves({ papel: 'adulto', nivel: null })).toBe(false)
    expect(podeGerirChaves({ papel: 'filho', nivel: 'aal2' })).toBe(false)
    expect(podeGerirChaves({ papel: 'quadro', nivel: 'aal2' })).toBe(false)
    expect(podeGerirChaves({ papel: null, nivel: 'aal2' })).toBe(false)
  })
})

describe('chaveDeTeste', () => {
  it('só o valor "sim" liga (sem diferenciar maiúscula); ausente ou outra coisa = chave normal', () => {
    expect(chaveDeTeste({ MUSE_CHAVE_DE_TESTE: 'sim' })).toBe(true)
    expect(chaveDeTeste({ MUSE_CHAVE_DE_TESTE: ' SIM ' })).toBe(true)
    for (const v of [undefined, '', 'nao', 'true', '1']) expect(chaveDeTeste({ MUSE_CHAVE_DE_TESTE: v })).toBe(false)
    expect(chaveDeTeste({})).toBe(false)
  })
})
