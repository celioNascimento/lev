import { describe, expect, it, vi } from 'vitest'
import { chavesDoPapel, lerPreferenciasDeAviso, salvarPreferenciaDeAviso, type AvisosPreferenciasRepo } from './avisos-preferencias'

const repoFalso = (o: Partial<AvisosPreferenciasRepo> = {}): AvisosPreferenciasRepo => ({
  ler: vi.fn(async () => null),
  gravar: vi.fn(async () => undefined),
  ...o,
})

describe('chavesDoPapel', () => {
  it('adulto vê as cinco; filho não vê "contas" nem "valores"; o tablet não vê nenhuma', () => {
    expect(chavesDoPapel('adulto')).toEqual(['contas', 'compromissos', 'casa', 'cartao', 'resumo', 'valores'])
    expect(chavesDoPapel('filho')).toEqual(['compromissos', 'casa', 'resumo'])
    expect(chavesDoPapel('quadro')).toEqual([])
  })
})

describe('lerPreferenciasDeAviso', () => {
  it('sem linha guardada, tudo ligado', async () => {
    expect(await lerPreferenciasDeAviso(repoFalso(), 'u1')).toEqual({ contas: true, compromissos: true, casa: true, cartao: true, resumo: true, valores: true })
  })
  it('devolve o que a pessoa guardou', async () => {
    const guardado = { contas: true, compromissos: false, casa: true, cartao: true, resumo: true, valores: true }
    expect(await lerPreferenciasDeAviso(repoFalso({ ler: vi.fn(async () => guardado) }), 'u1')).toEqual(guardado)
  })
  it('se a leitura falha, mostra o padrão (tudo ligado) sem quebrar a tela', async () => {
    const erro = vi.spyOn(console, 'error').mockImplementation(() => undefined)
    expect(await lerPreferenciasDeAviso(repoFalso({ ler: vi.fn(async () => { throw new Error('banco fora') }) }), 'u1')).toEqual({ contas: true, compromissos: true, casa: true, cartao: true, resumo: true, valores: true })
    erro.mockRestore()
  })
  it('o padrão devolvido é uma cópia (ninguém altera o original)', async () => {
    const a = await lerPreferenciasDeAviso(repoFalso(), 'u1')
    a.contas = false
    expect((await lerPreferenciasDeAviso(repoFalso(), 'u1')).contas).toBe(true)
  })
})

describe('salvarPreferenciaDeAviso', () => {
  it('grava só a chave pedida, na linha da própria pessoa', async () => {
    const repo = repoFalso()
    expect(await salvarPreferenciaDeAviso(repo, 'u1', 'adulto', { chave: 'compromissos', valor: false })).toEqual({ ok: true })
    expect(repo.gravar).toHaveBeenCalledWith('u1', 'compromissos', false)
  })
  it('adulto liga e desliga as três', async () => {
    const repo = repoFalso()
    for (const chave of ['contas', 'compromissos', 'resumo']) expect((await salvarPreferenciaDeAviso(repo, 'u1', 'adulto', { chave, valor: true })).ok).toBe(true)
    expect(repo.gravar).toHaveBeenCalledTimes(3)
  })
  it('filho pode mexer em compromissos e resumo, mas não em contas', async () => {
    const repo = repoFalso()
    expect((await salvarPreferenciaDeAviso(repo, 'f1', 'filho', { chave: 'resumo', valor: false })).ok).toBe(true)
    const r = await salvarPreferenciaDeAviso(repo, 'f1', 'filho', { chave: 'contas', valor: false })
    expect(r).toMatchObject({ ok: false })
    expect(repo.gravar).toHaveBeenCalledTimes(1)
  })
  it('o tablet não grava nada', async () => {
    const repo = repoFalso()
    expect((await salvarPreferenciaDeAviso(repo, 'q1', 'quadro', { chave: 'resumo', valor: false })).ok).toBe(false)
    expect(repo.gravar).not.toHaveBeenCalled()
  })
  it.each([
    [null],
    [undefined],
    ['contas'],
    [{ chave: 'outra', valor: true }],
    [{ chave: 'contas' }],
    [{ chave: 'contas', valor: 'sim' }],
    [{ chave: 'contas', valor: 1 }],
    [{ chave: '__proto__', valor: true }],
  ])('entrada inválida %j é recusada sem gravar', async (entrada) => {
    const repo = repoFalso()
    expect((await salvarPreferenciaDeAviso(repo, 'u1', 'adulto', entrada)).ok).toBe(false)
    expect(repo.gravar).not.toHaveBeenCalled()
  })
  it('sem pessoa logada, recusa', async () => {
    const repo = repoFalso()
    expect((await salvarPreferenciaDeAviso(repo, '', 'adulto', { chave: 'contas', valor: true })).ok).toBe(false)
    expect(repo.gravar).not.toHaveBeenCalled()
  })
  it('falha do banco vira mensagem amigável, sem vazar o erro técnico', async () => {
    const erro = vi.spyOn(console, 'error').mockImplementation(() => undefined)
    const r = await salvarPreferenciaDeAviso(repoFalso({ gravar: vi.fn(async () => { throw new Error('tabela secreta xyz') }) }), 'u1', 'adulto', { chave: 'contas', valor: false })
    expect(r.ok).toBe(false)
    expect(JSON.stringify(r)).not.toContain('secreta')
    erro.mockRestore()
  })
})

describe('chave "casa"', () => {
  it('adulto e filho gravam a chave "casa"; o tablet não', async () => {
    const r = repoFalso()
    expect(await salvarPreferenciaDeAviso(r, 'u1', 'adulto', { chave: 'casa', valor: false })).toEqual({ ok: true })
    expect(await salvarPreferenciaDeAviso(r, 'u2', 'filho', { chave: 'casa', valor: false })).toEqual({ ok: true })
    expect(r.gravar).toHaveBeenCalledWith('u2', 'casa', false)
    expect((await salvarPreferenciaDeAviso(r, 'u3', 'quadro', { chave: 'casa', valor: false })).ok).toBe(false)
  })
})
