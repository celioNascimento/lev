import { describe, expect, it } from 'vitest'
import { estadoDaConexao, montarConexoes, type ConexaoBruta } from './conexoes'

const HOJE = '2026-11-29'
const base: ConexaoBruta = { id: 'c1', itemId: 'item-1', apelido: 'MeuPluggy', status: 'UPDATED', ultimaLeituraEm: '2026-11-29T19:50:00Z', autorizacaoExpiraEm: '2027-11-29T00:00:00Z', contas: [] }

describe('estadoDaConexao', () => {
  it('sem nenhuma leitura ainda, está carregando', () => {
    expect(estadoDaConexao({ ...base, ultimaLeituraEm: null, status: 'UPDATING' }, HOJE)).toBe('carregando')
  })
  it('com leitura feita, está pronto', () => {
    expect(estadoDaConexao(base, HOJE)).toBe('pronto')
  })
  it('quando o Pluggy pede ação da pessoa, é para reconectar (mesmo já tendo lido antes)', () => {
    for (const status of ['LOGIN_ERROR', 'OUTDATED', 'WAITING_USER_INPUT', 'WAITING_USER_ACTION']) {
      expect(estadoDaConexao({ ...base, status }, HOJE)).toBe('reconectar')
    }
  })
  it('autorização vencida vale mais que o resto; no próprio dia ainda não venceu', () => {
    expect(estadoDaConexao({ ...base, autorizacaoExpiraEm: '2026-11-28T12:00:00Z', status: 'LOGIN_ERROR' }, HOJE)).toBe('vencida')
    expect(estadoDaConexao({ ...base, autorizacaoExpiraEm: '2026-11-29T23:00:00Z' }, HOJE)).toBe('pronto')
  })
})

describe('montarConexoes', () => {
  it('mostra os nomes das contas lidas e o texto de cada estado em português simples', () => {
    const r = montarConexoes(
      [
        { ...base, contas: ['Conta Itaú', 'Cartão Itaú'] },
        { ...base, id: 'c2', ultimaLeituraEm: null, status: 'UPDATING' },
        { ...base, id: 'c3', status: 'LOGIN_ERROR' },
        { ...base, id: 'c4', autorizacaoExpiraEm: '2026-01-01T00:00:00Z' },
      ],
      HOJE,
    )
    expect(r[0]).toMatchObject({ titulo: 'Conta Itaú, Cartão Itaú', estado: 'pronto' })
    expect(r[0].texto).toMatch(/^Pronto · atualizado hoje às /)
    expect(r[1]).toMatchObject({ titulo: 'MeuPluggy', estado: 'carregando' })
    expect(r[1].texto).toMatch(/Carregando os dados/)
    expect(r[2].texto).toMatch(/reconectar no Meu Pluggy/)
    expect(r[3].texto).toMatch(/autorização venceu/)
  })
})

describe('podeRemover', () => {
  const vazia = { ...base, ultimaLeituraEm: null, status: 'UPDATING', contas: [] as string[] }
  it('só conexão sem leitura, sem contas e que não vem da Vercel', () => {
    expect(montarConexoes([vazia], HOJE)[0].podeRemover).toBe(true)
    expect(montarConexoes([base], HOJE)[0].podeRemover).toBe(false) // já leu
    expect(montarConexoes([{ ...vazia, contas: ['Conta Itaú'] }], HOJE)[0].podeRemover).toBe(false)
    expect(montarConexoes([vazia], HOJE, ['item-1'])[0].podeRemover).toBe(false) // protegida
    expect(montarConexoes([vazia], HOJE, ['outro'])[0].podeRemover).toBe(true)
  })
})

describe('conexão com a leitura pausada (consentimento retirado)', () => {
  it('pausada vale mais que qualquer outro estado', () => {
    expect(estadoDaConexao({ ...base, pausada: true, status: 'LOGIN_ERROR', autorizacaoExpiraEm: '2026-11-28T12:00:00Z' }, HOJE)).toBe('pausada')
  })
  it('o texto explica que os dados já lidos continuam', () => {
    const [c] = montarConexoes([{ ...base, pausada: true }], HOJE)
    expect(c.estado).toBe('pausada')
    expect(c.texto).toMatch(/Os dados já lidos continuam/)
  })
})

describe('montarConexoes: consentimento', () => {
  it('sem a lista de consentimentos, a tela não mostra o consentimento', () => {
    expect(montarConexoes([base], HOJE)[0].consentimento).toBeUndefined()
  })
  it('registrado, ausente e retirado', () => {
    const r = montarConexoes([base, { ...base, id: 'c2' }, { ...base, id: 'c3', pausada: true }], HOJE, [], ['c1', 'c3'])
    expect(r.map((c) => c.consentimento)).toEqual(['registrado', 'ausente', 'retirado'])
  })
})

