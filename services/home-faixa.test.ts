import { describe, expect, it, vi } from 'vitest'
import { lerFontesFora, salvarFontesFora, type FaixaRepo } from './home-faixa'

const repo = (o: Partial<FaixaRepo> = {}): FaixaRepo => ({ ler: async () => null, gravar: async () => true, ...o })

describe('lerFontesFora', () => {
  it('limpa o que veio do banco', async () => {
    expect(await lerFontesFora(repo({ ler: async () => ['veiculo', 'xpto', 'conta'] }), 'adulto')).toEqual(['conta', 'veiculo'])
  })

  it('nada salvo, recurso ausente ou erro de leitura: tudo ligado, sem derrubar a tela', async () => {
    const erro = vi.spyOn(console, 'error').mockImplementation(() => {})
    expect(await lerFontesFora(repo(), 'adulto')).toEqual([])
    expect(await lerFontesFora(repo({ ler: async () => undefined }), 'adulto')).toEqual([])
    expect(await lerFontesFora(repo({ ler: async () => { throw new Error('caiu') } }), 'adulto')).toEqual([])
    erro.mockRestore()
  })
})

describe('salvarFontesFora', () => {
  it('grava a lista já validada', async () => {
    const gravar = vi.fn(async () => true)
    expect(await salvarFontesFora(repo({ gravar }), 'adulto', ['agenda', 'conta'])).toEqual({ ok: true })
    expect(gravar).toHaveBeenCalledWith(['conta', 'agenda'])
  })

  it('não grava entrada inválida nem fonte de outro papel', async () => {
    const gravar = vi.fn(async () => true)
    expect((await salvarFontesFora(repo({ gravar }), 'adulto', ['xpto'])).ok).toBe(false)
    expect((await salvarFontesFora(repo({ gravar }), 'filho', ['conta'])).ok).toBe(false)
    expect(gravar).not.toHaveBeenCalled()
  })

  it('sem perfil (nome ainda não escolhido) e falha de gravação dão mensagem', async () => {
    const erro = vi.spyOn(console, 'error').mockImplementation(() => {})
    expect(await salvarFontesFora(repo({ gravar: async () => false }), 'adulto', [])).toEqual({ ok: false, erro: expect.stringContaining('nome') })
    expect(await salvarFontesFora(repo({ gravar: async () => { throw new Error('x') } }), 'adulto', [])).toEqual({ ok: false, erro: expect.stringContaining('Tente de novo') })
    erro.mockRestore()
  })
})
