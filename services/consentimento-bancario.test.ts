import { describe, expect, it, vi } from 'vitest'
import { registrarConsentimentoDaConexao, retirarConsentimentoDaConexao, type ConsentimentoBancarioDeps } from './consentimento-bancario'

const CONEXAO = '11111111-2222-3333-4444-555555555555'
const AGORA = new Date('2026-12-05T12:00:00Z')

function deps(o: { casa?: string | null; daCasa?: boolean; falha?: boolean } = {}): ConsentimentoBancarioDeps {
  return {
    obterCasaId: vi.fn(async () => (o.casa === undefined ? 'casa' : o.casa)),
    conexaoDaCasa: vi.fn(async () => o.daCasa ?? true),
    registrar: vi.fn(async () => { if (o.falha) throw new Error('x') }),
    retirar: vi.fn(async () => { if (o.falha) throw new Error('x') }),
  }
}

describe('registrarConsentimentoDaConexao', () => {
  it('registra quando a pessoa marcou e a conexão é da casa', async () => {
    const d = deps()
    expect(await registrarConsentimentoDaConexao(d, { conexaoId: CONEXAO, aceito: true })).toEqual({ ok: true })
    expect(d.conexaoDaCasa).toHaveBeenCalledWith('casa', CONEXAO)
    expect(d.registrar).toHaveBeenCalledWith(CONEXAO)
  })
  it('sem marcar (ou valor que não seja true), não grava nem consulta', async () => {
    for (const aceito of [false, undefined, 'true', 1]) {
      const d = deps()
      expect((await registrarConsentimentoDaConexao(d, { conexaoId: CONEXAO, aceito })).ok).toBe(false)
      expect(d.obterCasaId).not.toHaveBeenCalled()
      expect(d.registrar).not.toHaveBeenCalled()
    }
  })
  it('id mal formado, sem acesso ou conexão de outra casa: recusa', async () => {
    for (const [e, d] of [[{ conexaoId: 'abc', aceito: true }, deps()], [{ conexaoId: CONEXAO, aceito: true }, deps({ casa: null })], [{ conexaoId: CONEXAO, aceito: true }, deps({ daCasa: false })]] as const) {
      expect((await registrarConsentimentoDaConexao(d, e)).ok).toBe(false)
      expect(d.registrar).not.toHaveBeenCalled()
    }
  })
  it('falha do banco vira mensagem em português', async () => {
    expect(await registrarConsentimentoDaConexao(deps({ falha: true }), { conexaoId: CONEXAO, aceito: true })).toEqual({ ok: false, erro: expect.stringContaining('Tente de novo') })
  })
})

describe('retirarConsentimentoDaConexao', () => {
  it('retira (pausa a leitura) quando a conexão é da casa', async () => {
    const d = deps()
    expect(await retirarConsentimentoDaConexao(d, { conexaoId: CONEXAO }, AGORA)).toEqual({ ok: true })
    expect(d.retirar).toHaveBeenCalledWith(CONEXAO, AGORA)
  })
  it('id mal formado, sem acesso ou conexão de outra casa: não retira', async () => {
    for (const [e, d] of [[{ conexaoId: 'x' }, deps()], [{ conexaoId: CONEXAO }, deps({ casa: null })], [{ conexaoId: CONEXAO }, deps({ daCasa: false })]] as const) {
      expect((await retirarConsentimentoDaConexao(d, e, AGORA)).ok).toBe(false)
      expect(d.retirar).not.toHaveBeenCalled()
    }
  })
  it('falha do banco: avisa', async () => {
    expect((await retirarConsentimentoDaConexao(deps({ falha: true }), { conexaoId: CONEXAO }, AGORA)).ok).toBe(false)
  })
})
