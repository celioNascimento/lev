import { describe, expect, it, vi } from 'vitest'
import { definirCategoriaInvestimento, tirarCategoriaInvestimento, type CategoriaInvestimentoRepo } from './categoria-investimento'

const ID1 = '11111111-1111-4111-8111-111111111111'
const ID2 = '22222222-2222-4222-8222-222222222222'

function repo(o: Partial<CategoriaInvestimentoRepo> = {}): CategoriaInvestimentoRepo {
  return { obterCasaId: async () => 'casa', contarVisiveis: async (ids) => ids.length, gravar: vi.fn(async () => {}), apagar: vi.fn(async () => {}), ...o }
}

describe('categoria do investimento', () => {
  it('grava o nome limpo para todos os ids, sem repetir', async () => {
    const r = repo()
    expect(await definirCategoriaInvestimento(r, { investimentoIds: [ID1, ID2, ID1], categoria: '  Reserva   de emergência ' })).toEqual({ ok: true })
    expect(r.gravar).toHaveBeenCalledWith('casa', [ID1, ID2], 'Reserva de emergência')
  })
  it('recusa nome vazio, nome longo, ids ruins e lista vazia', async () => {
    const r = repo()
    expect((await definirCategoriaInvestimento(r, { investimentoIds: [ID1], categoria: '  ' })).ok).toBe(false)
    expect((await definirCategoriaInvestimento(r, { investimentoIds: [ID1], categoria: 'x'.repeat(41) })).ok).toBe(false)
    expect((await definirCategoriaInvestimento(r, { investimentoIds: ['nao-e-uuid'], categoria: 'A' })).ok).toBe(false)
    expect((await definirCategoriaInvestimento(r, { investimentoIds: [], categoria: 'A' })).ok).toBe(false)
    expect(r.gravar).not.toHaveBeenCalled()
  })
  it('recusa investimento que a pessoa não enxerga e sessão sem casa', async () => {
    const r1 = repo({ contarVisiveis: async () => 0 })
    expect(await definirCategoriaInvestimento(r1, { investimentoIds: [ID1], categoria: 'A' })).toMatchObject({ ok: false })
    expect(r1.gravar).not.toHaveBeenCalled()
    const r2 = repo({ obterCasaId: async () => null })
    expect(await definirCategoriaInvestimento(r2, { investimentoIds: [ID1], categoria: 'A' })).toMatchObject({ ok: false })
    expect(await tirarCategoriaInvestimento(r2, { investimentoIds: [ID1] })).toMatchObject({ ok: false })
  })
  it('tira a categoria e devolve erro amigável se o banco falhar', async () => {
    const r = repo()
    expect(await tirarCategoriaInvestimento(r, { investimentoIds: [ID1] })).toEqual({ ok: true })
    expect(r.apagar).toHaveBeenCalledWith([ID1])
    const ruim = repo({ gravar: async () => { throw new Error('boom') } })
    vi.spyOn(console, 'error').mockImplementation(() => {})
    expect(await definirCategoriaInvestimento(ruim, { investimentoIds: [ID1], categoria: 'A' })).toMatchObject({ ok: false })
  })
})
