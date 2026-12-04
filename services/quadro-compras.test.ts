import { describe, expect, it, vi } from 'vitest'
import { adicionarCompra, apagarCompra, limparCompras, marcarCompra, type ComprasRepo } from './quadro-compras'

const ID = '11111111-1111-4111-8111-111111111111'

function repo(o: Partial<ComprasRepo> = {}): ComprasRepo {
  return {
    contexto: async () => ({ casaId: 'casa', papel: 'adulto' }),
    contarAbertos: async () => 0,
    inserir: vi.fn(async () => {}),
    marcar: vi.fn(async () => {}),
    apagar: vi.fn(async () => {}),
    limparComprados: vi.fn(async () => {}),
    ...o,
  }
}

describe('adicionarCompra', () => {
  it('grava o item limpo na casa da pessoa', async () => {
    const r = repo()
    expect(await adicionarCompra(r, 'u1', { nome: ' Leite ', loja: 'Mercado' })).toEqual({ ok: true })
    expect(r.inserir).toHaveBeenCalledWith('casa', 'u1', { nome: 'Leite', loja: 'Mercado', quantidade: null })
  })
  it('filho também pode adicionar', async () => {
    const r = repo({ contexto: async () => ({ casaId: 'casa', papel: 'filho' }) })
    expect((await adicionarCompra(r, 'u1', { nome: 'Pão' })).ok).toBe(true)
  })
  it('o tablet só lê: nada é gravado', async () => {
    const r = repo({ contexto: async () => ({ casaId: 'casa', papel: 'quadro' }) })
    const resp = await adicionarCompra(r, 'u1', { nome: 'Pão' })
    expect(resp.ok).toBe(false)
    expect(r.inserir).not.toHaveBeenCalled()
  })
  it('sem acesso à casa (ou sem segundo fator), nada é gravado', async () => {
    const r = repo({ contexto: async () => null })
    expect((await adicionarCompra(r, 'u1', { nome: 'Pão' })).ok).toBe(false)
    expect(r.inserir).not.toHaveBeenCalled()
  })
  it('nome vazio é recusado antes de ir ao banco', async () => {
    const r = repo()
    expect((await adicionarCompra(r, 'u1', { nome: '' })).ok).toBe(false)
    expect(r.inserir).not.toHaveBeenCalled()
  })
  it('lista cheia não aceita mais', async () => {
    const r = repo({ contarAbertos: async () => 300 })
    expect((await adicionarCompra(r, 'u1', { nome: 'Pão' })).ok).toBe(false)
    expect(r.inserir).not.toHaveBeenCalled()
  })
})

describe('marcarCompra', () => {
  it('marca e desmarca pela casa da pessoa', async () => {
    const r = repo()
    expect(await marcarCompra(r, 'u1', { id: ID, comprado: true })).toEqual({ ok: true })
    expect(r.marcar).toHaveBeenCalledWith('casa', ID, true, 'u1')
  })
  it('recusa id ou valor inválido e o tablet', async () => {
    const r = repo()
    expect((await marcarCompra(r, 'u1', { id: 'x', comprado: true })).ok).toBe(false)
    expect((await marcarCompra(r, 'u1', { id: ID, comprado: 'sim' })).ok).toBe(false)
    const t = repo({ contexto: async () => ({ casaId: 'casa', papel: 'quadro' }) })
    expect((await marcarCompra(t, 'u1', { id: ID, comprado: true })).ok).toBe(false)
    expect(r.marcar).not.toHaveBeenCalled()
    expect(t.marcar).not.toHaveBeenCalled()
  })
})

describe('apagarCompra e limparCompras', () => {
  it('apagam só na casa da pessoa', async () => {
    const r = repo()
    expect(await apagarCompra(r, ID)).toEqual({ ok: true })
    expect(r.apagar).toHaveBeenCalledWith('casa', ID)
    expect(await limparCompras(r)).toEqual({ ok: true })
    expect(r.limparComprados).toHaveBeenCalledWith('casa')
  })
  it('o tablet e quem não tem acesso não apagam', async () => {
    const t = repo({ contexto: async () => ({ casaId: 'casa', papel: 'quadro' }) })
    const n = repo({ contexto: async () => null })
    expect((await apagarCompra(t, ID)).ok).toBe(false)
    expect((await limparCompras(n)).ok).toBe(false)
    expect(t.apagar).not.toHaveBeenCalled()
    expect(n.limparComprados).not.toHaveBeenCalled()
  })
  it('id inválido é recusado', async () => {
    expect((await apagarCompra(repo(), 'x')).ok).toBe(false)
  })
})
