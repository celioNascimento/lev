import { describe, expect, it, vi } from 'vitest'
import type { ContextoGestao } from './familia-gestao'
import { aceitarTextos, lerSituacaoDoAceite, type AceiteRepo, type FilhoSemAceite } from './aceite'

const V = '2026-12'
const GESTOR: ContextoGestao = { casaId: 'c', papel: 'adulto', podeGerir: true }
const leo: FilhoSemAceite = { userId: 'leo', nome: 'Léo' }
const bia: FilhoSemAceite = { userId: 'bia', nome: null }

function repo(o: { ctx?: ContextoGestao | null; filhos?: FilhoSemAceite[]; falhaEm?: string } = {}): AceiteRepo {
  return {
    contexto: async () => (o.ctx === undefined ? GESTOR : o.ctx),
    filhosSemAceite: vi.fn(async () => o.filhos ?? []),
    registrar: vi.fn(async (a) => { if (o.falhaEm === a.userId) throw new Error('x') }),
    marcar: vi.fn(async () => {}),
  }
}

describe('lerSituacaoDoAceite', () => {
  it('filho: só espera o responsável', async () => {
    const r = repo({ ctx: { casaId: 'c', papel: 'filho', podeGerir: false }, filhos: [leo] })
    expect(await lerSituacaoDoAceite(r, V)).toEqual({ papel: 'filho', podeAceitarPelosFilhos: false, filhosPendentes: [] })
    expect(r.filhosSemAceite).not.toHaveBeenCalled()
  })
  it('adulto que gere a família: vê os filhos pendentes', async () => {
    expect(await lerSituacaoDoAceite(repo({ filhos: [leo, bia] }), V)).toEqual({ papel: 'adulto', podeAceitarPelosFilhos: true, filhosPendentes: [leo, bia] })
  })
  it('adulto sem permissão de gerir, ou sem família: aceita só por si', async () => {
    for (const ctx of [{ casaId: 'c', papel: 'adulto', podeGerir: false } as ContextoGestao, null]) {
      const r = repo({ ctx, filhos: [leo] })
      expect(await lerSituacaoDoAceite(r, V)).toEqual({ papel: 'adulto', podeAceitarPelosFilhos: false, filhosPendentes: [] })
      expect(r.filhosSemAceite).not.toHaveBeenCalled()
    }
  })
})

describe('aceitarTextos', () => {
  it('sem marcar (ou com valor que não seja true), não grava nada', async () => {
    for (const aceito of [false, undefined, 'true', 1]) {
      const r = repo()
      expect((await aceitarTextos(r, 'ana', { aceito, pelosFilhos: false }, V)).ok).toBe(false)
      expect(r.registrar).not.toHaveBeenCalled()
      expect(r.marcar).not.toHaveBeenCalled()
    }
  })
  it('adulto: registra a prova e depois marca a conta', async () => {
    const r = repo()
    expect(await aceitarTextos(r, 'ana', { aceito: true, pelosFilhos: false }, V)).toEqual({ ok: true })
    expect(r.registrar).toHaveBeenCalledWith({ userId: 'ana', tipo: 'termos_privacidade', versao: V, origem: 'tela_de_aceite' })
    expect(r.marcar).toHaveBeenCalledWith('ana', V)
    expect(r.filhosSemAceite).not.toHaveBeenCalled()
  })
  it('filho e tablet não aceitam por conta própria', async () => {
    for (const papel of ['filho', 'quadro'] as const) {
      const r = repo({ ctx: { casaId: 'c', papel, podeGerir: false } })
      expect((await aceitarTextos(r, 'leo', { aceito: true, pelosFilhos: true }, V)).ok).toBe(false)
      expect(r.registrar).not.toHaveBeenCalled()
    }
  })
  it('pelos filhos: o servidor lê quem está pendente (não confia na tela) e registra quem aceitou', async () => {
    const r = repo({ filhos: [leo, bia] })
    expect((await aceitarTextos(r, 'ana', { aceito: true, pelosFilhos: true }, V)).ok).toBe(true)
    expect(r.registrar).toHaveBeenCalledWith({ userId: 'leo', tipo: 'responsavel_menor', versao: V, origem: 'renovacao_do_responsavel', responsavelId: 'ana' })
    expect(r.registrar).toHaveBeenCalledWith({ userId: 'bia', tipo: 'responsavel_menor', versao: V, origem: 'renovacao_do_responsavel', responsavelId: 'ana' })
    expect(r.marcar).toHaveBeenCalledWith('leo', V)
    expect(r.marcar).toHaveBeenCalledWith('bia', V)
    expect(r.marcar).toHaveBeenCalledWith('ana', V)
  })
  it('sem marcar a caixa dos filhos, eles continuam pendentes', async () => {
    const r = repo({ filhos: [leo] })
    expect((await aceitarTextos(r, 'ana', { aceito: true, pelosFilhos: false }, V)).ok).toBe(true)
    expect(r.registrar).toHaveBeenCalledTimes(1)
  })
  it('adulto sem permissão de gerir não aceita por filhos, mesmo mandando a caixa marcada', async () => {
    const r = repo({ ctx: { casaId: 'c', papel: 'adulto', podeGerir: false }, filhos: [leo] })
    expect((await aceitarTextos(r, 'ana', { aceito: true, pelosFilhos: true }, V)).ok).toBe(true)
    expect(r.filhosSemAceite).not.toHaveBeenCalled()
    expect(r.registrar).toHaveBeenCalledTimes(1)
  })
  it('falha ao registrar um filho: o adulto não é marcado (continua na tela para tentar de novo)', async () => {
    const r = repo({ filhos: [leo], falhaEm: 'leo' })
    const x = await aceitarTextos(r, 'ana', { aceito: true, pelosFilhos: true }, V)
    expect(x.ok).toBe(false)
    expect(r.marcar).not.toHaveBeenCalledWith('ana', V)
  })
})
