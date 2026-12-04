import { describe, expect, it, vi } from 'vitest'
import { disposicaoPadrao } from '@/lib/home/blocos'
import { lerDisposicao, restaurarDisposicao, salvarDisposicao, type DisposicaoRepo } from './home-disposicao'

const repo = (o: Partial<DisposicaoRepo> = {}): DisposicaoRepo => ({ ler: async () => null, gravar: async () => true, ...o })

describe('lerDisposicao', () => {
  it('sem nada salvo ou sem o recurso, vale o padrão', async () => {
    expect(await lerDisposicao(repo(), 'adulto')).toEqual(disposicaoPadrao('adulto'))
    expect(await lerDisposicao(repo({ ler: async () => undefined }), 'adulto')).toEqual(disposicaoPadrao('adulto'))
  })

  it('usa o que está salvo', async () => {
    const r = await lerDisposicao(repo({ ler: async () => [{ id: 'saldo', ligado: false }] }), 'adulto')
    expect(r[0]).toEqual({ id: 'saldo', ligado: false })
  })

  it('se a leitura falhar, não derruba a tela: padrão', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    expect(await lerDisposicao(repo({ ler: async () => Promise.reject(new Error('x')) }), 'filho')).toEqual(disposicaoPadrao('filho'))
  })
})

describe('salvarDisposicao', () => {
  it('grava a lista completa e válida', async () => {
    const gravar = vi.fn(async () => true)
    const r = await salvarDisposicao(repo({ gravar }), 'adulto', [{ id: 'fatura', ligado: false }])
    expect(r).toEqual({ ok: true })
    const gravada = (gravar.mock.calls[0] as unknown[])[0] as { id: string }[]
    expect(gravada[0]).toEqual({ id: 'fatura', ligado: false })
    expect(gravada).toHaveLength(disposicaoPadrao('adulto').length)
  })

  it('entrada inválida não chega ao banco', async () => {
    const gravar = vi.fn(async () => true)
    expect((await salvarDisposicao(repo({ gravar }), 'adulto', 'lixo')).ok).toBe(false)
    expect((await salvarDisposicao(repo({ gravar }), 'filho', [{ id: 'saldo', ligado: true }])).ok).toBe(false)
    expect(gravar).not.toHaveBeenCalled()
  })

  it('sem perfil (nome ainda não escolhido), explica o que fazer', async () => {
    const r = await salvarDisposicao(repo({ gravar: async () => false }), 'adulto', [{ id: 'saldo', ligado: true }])
    expect(r).toMatchObject({ ok: false })
    expect(r.ok === false && r.erro).toContain('nome')
  })

  it('erro do banco vira mensagem amigável', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    const r = await salvarDisposicao(repo({ gravar: async () => Promise.reject(new Error('boom')) }), 'adulto', [{ id: 'saldo', ligado: true }])
    expect(r).toEqual({ ok: false, erro: 'Não foi possível salvar agora. Tente de novo em instantes.' })
  })
})

describe('restaurarDisposicao', () => {
  it('apaga o salvo (grava null)', async () => {
    const gravar = vi.fn(async () => true)
    expect(await restaurarDisposicao(repo({ gravar }))).toEqual({ ok: true })
    expect(gravar).toHaveBeenCalledWith(null)
  })
})
