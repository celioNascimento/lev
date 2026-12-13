import { describe, expect, it, vi } from 'vitest'
import { salvarCusto, type CustosRepo } from './quadro-custos'

const ID = '11111111-1111-4111-8111-111111111111'

function repo(o: Partial<CustosRepo> = {}): CustosRepo {
  return {
    contexto: async () => ({ casaId: 'casa', papel: 'adulto' }),
    categorias: async () => ['Lazer', 'Saúde', 'Outros'],
    compromissoDaCasa: async () => true,
    gravar: vi.fn(async () => {}),
    remover: vi.fn(async () => {}),
    ...o,
  }
}

describe('salvarCusto', () => {
  it('adulto guarda valor e categoria (nome oficial, sem diferença de acento ou caixa)', async () => {
    const r = repo()
    expect(await salvarCusto(r, { compromissoId: ID, valor: '150,50', categoria: ' saude ' })).toEqual({ ok: true })
    expect(r.gravar).toHaveBeenCalledWith('casa', ID, 150.5, 'Saúde')
  })

  it('os dois campos vazios tiram o custo', async () => {
    const r = repo()
    expect(await salvarCusto(r, { compromissoId: ID, valor: '', categoria: '' })).toEqual({ ok: true })
    expect(r.remover).toHaveBeenCalledWith('casa', ID)
    expect(r.gravar).not.toHaveBeenCalled()
  })

  it('filho e tablet não mexem no custo', async () => {
    for (const papel of ['filho', 'quadro'] as const) {
      const r = repo({ contexto: async () => ({ casaId: 'casa', papel }) })
      const res = await salvarCusto(r, { compromissoId: ID, valor: '10', categoria: 'Lazer' })
      expect(res.ok).toBe(false)
      expect(r.gravar).not.toHaveBeenCalled()
      expect((await salvarCusto(r, { compromissoId: ID })).ok).toBe(false)
      expect(r.remover).not.toHaveBeenCalled()
    }
  })

  it('sem sessão ou sem família, recusa', async () => {
    const r = repo({ contexto: async () => null })
    expect((await salvarCusto(r, { compromissoId: ID, valor: '10', categoria: 'Lazer' })).ok).toBe(false)
    expect(r.gravar).not.toHaveBeenCalled()
  })

  it('compromisso de outra casa ou que não existe não ganha custo', async () => {
    const r = repo({ compromissoDaCasa: async () => false })
    const res = await salvarCusto(r, { compromissoId: ID, valor: '10', categoria: 'Lazer' })
    expect(res).toEqual({ ok: false, erro: 'Compromisso não encontrado.' })
    expect(r.gravar).not.toHaveBeenCalled()
    expect((await salvarCusto(repo(), { compromissoId: 'abc', valor: '10', categoria: 'Lazer' })).ok).toBe(false)
    expect((await salvarCusto(repo(), { compromissoId: 7, valor: '10', categoria: 'Lazer' })).ok).toBe(false)
  })

  it('valor sem categoria, categoria desconhecida e valor ruim são recusados sem gravar', async () => {
    const r = repo()
    expect((await salvarCusto(r, { compromissoId: ID, valor: '10', categoria: '' })).ok).toBe(false)
    expect((await salvarCusto(r, { compromissoId: ID, valor: '10', categoria: 'Viagem a Marte' })).ok).toBe(false)
    expect((await salvarCusto(r, { compromissoId: ID, valor: 'abc', categoria: 'Lazer' })).ok).toBe(false)
    expect((await salvarCusto(r, { compromissoId: ID, valor: '-3', categoria: 'Lazer' })).ok).toBe(false)
    expect(r.gravar).not.toHaveBeenCalled()
    expect(r.remover).not.toHaveBeenCalled()
  })
})
