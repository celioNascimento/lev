import { describe, expect, it, vi } from 'vitest'
import { apagarTag, atualizarTag, criarTag, marcarComTag, tirarDaTag, type TagsRepo } from './tags'

const TAG = '11111111-1111-4111-8111-111111111111'
const T1 = '22222222-2222-4222-8222-222222222222'
const T2 = '33333333-3333-4333-8333-333333333333'

function repo(o: Partial<TagsRepo> = {}): TagsRepo {
  return {
    obterCasaId: async () => 'casa',
    tagVisivel: async () => true,
    contarTransacoesVisiveis: async (ids) => ids.length,
    criar: vi.fn(async () => ({ id: TAG })),
    atualizar: vi.fn(async () => 'ok' as const),
    apagar: vi.fn(async () => {}),
    marcar: vi.fn(async () => {}),
    desmarcar: vi.fn(async () => {}),
    ...o,
  }
}

describe('criarTag', () => {
  it('cria com nome limpo, período e fora da média', async () => {
    const r = repo()
    const res = await criarTag(r, { nome: '  Viagem   Gramado ', foraDaMedia: true, inicio: '2026-11-20', fim: '2026-11-23' })
    expect(res).toEqual({ ok: true, id: TAG })
    expect(r.criar).toHaveBeenCalledWith('casa', { nome: 'Viagem Gramado', foraDaMedia: true, inicio: '2026-11-20', fim: '2026-11-23' })
  })
  it('período é opcional; fora da média só vale se for verdadeiro', async () => {
    const r = repo()
    await criarTag(r, { nome: 'Presente', foraDaMedia: 'sim' })
    expect(r.criar).toHaveBeenCalledWith('casa', { nome: 'Presente', foraDaMedia: false, inicio: null, fim: null })
  })
  it('recusa nome vazio ou longo e períodos inválidos', async () => {
    const r = repo()
    for (const e of [
      { nome: ' ' },
      { nome: 'x'.repeat(41) },
      { nome: 'A', inicio: '2026-11-20' },
      { nome: 'A', inicio: '2026-11-23', fim: '2026-11-20' },
      { nome: 'A', inicio: '2026-02-30', fim: '2026-03-02' },
      { nome: 'A', inicio: 'ontem', fim: 'hoje' },
    ]) expect((await criarTag(r, e)).ok).toBe(false)
    expect(r.criar).not.toHaveBeenCalled()
  })
  it('avisa quando o nome já existe e quando não há sessão', async () => {
    expect(await criarTag(repo({ criar: async () => 'nome_repetido' }), { nome: 'Viagem' })).toEqual({ ok: false, erro: 'Você já tem uma tag com esse nome.' })
    expect((await criarTag(repo({ obterCasaId: async () => null }), { nome: 'Viagem' })).ok).toBe(false)
  })
  it('erro do banco vira mensagem amigável', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    expect((await criarTag(repo({ criar: async () => { throw new Error('boom') } }), { nome: 'A' })).ok).toBe(false)
  })
})

describe('atualizar, apagar, marcar e tirar', () => {
  it('atualiza só uma tag que a pessoa enxerga', async () => {
    const r = repo()
    expect(await atualizarTag(r, { tagId: TAG, nome: 'Novo', foraDaMedia: true })).toEqual({ ok: true })
    expect(await atualizarTag(repo({ tagVisivel: async () => false }), { tagId: TAG, nome: 'Novo' })).toMatchObject({ ok: false })
    expect(await atualizarTag(r, { tagId: 'x', nome: 'Novo' })).toMatchObject({ ok: false })
  })
  it('apaga a tag (só as marcas)', async () => {
    const r = repo()
    expect(await apagarTag(r, { tagId: TAG })).toEqual({ ok: true })
    expect(r.apagar).toHaveBeenCalledWith(TAG)
    expect(await apagarTag(repo({ tagVisivel: async () => false }), { tagId: TAG })).toMatchObject({ ok: false })
  })
  it('marca compras, sem repetir ids, e informa quantas', async () => {
    const r = repo()
    expect(await marcarComTag(r, { tagId: TAG, transacaoIds: [T1, T2, T1] })).toEqual({ ok: true, afetadas: 2 })
    expect(r.marcar).toHaveBeenCalledWith('casa', TAG, [T1, T2])
  })
  it('recusa compra que a pessoa não enxerga, lista vazia e ids ruins', async () => {
    const r = repo({ contarTransacoesVisiveis: async () => 0 })
    expect(await marcarComTag(r, { tagId: TAG, transacaoIds: [T1] })).toMatchObject({ ok: false })
    expect(r.marcar).not.toHaveBeenCalled()
    expect(await marcarComTag(repo(), { tagId: TAG, transacaoIds: [] })).toMatchObject({ ok: false })
    expect(await marcarComTag(repo(), { tagId: TAG, transacaoIds: ['x'] })).toMatchObject({ ok: false })
  })
  it('tira a tag de compras', async () => {
    const r = repo()
    expect(await tirarDaTag(r, { tagId: TAG, transacaoIds: [T1] })).toEqual({ ok: true, afetadas: 1 })
    expect(r.desmarcar).toHaveBeenCalledWith(TAG, [T1])
    expect(await tirarDaTag(repo({ obterCasaId: async () => null }), { tagId: TAG, transacaoIds: [T1] })).toMatchObject({ ok: false })
  })
})
