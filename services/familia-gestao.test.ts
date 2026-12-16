import { describe, expect, it, vi } from 'vitest'
import type { MembroGestao } from '@/lib/familia/gestao'
import { definirPermissao, lerGestao, passarParaAdulto, removerPessoa, type ContextoGestao, type GestaoRepo } from './familia-gestao'

const U = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`
const g1: MembroGestao = { userId: U(1), nome: 'Ana', papel: 'adulto', podeGerir: true }
const ad: MembroGestao = { userId: U(2), nome: 'Caio', papel: 'adulto', podeGerir: false }
const fi: MembroGestao = { userId: U(3), nome: 'Léo', papel: 'filho', podeGerir: false }
const tab: MembroGestao = { userId: U(4), nome: 'Sala', papel: 'quadro', podeGerir: false }

function repo(o: { aberto?: boolean; ctx?: ContextoGestao | null; mfa?: boolean; membros?: MembroGestao[] } = {}): GestaoRepo {
  return {
    aberto: () => o.aberto ?? true,
    contexto: async () => (o.ctx === undefined ? { casaId: 'c', papel: 'adulto', podeGerir: true } : o.ctx),
    membros: async () => o.membros ?? [g1, ad, fi, tab],
    registro: async () => [],
    temSegundoFator: async () => o.mfa ?? true,
    remover: vi.fn(async () => {}),
    apagarLogin: vi.fn(async () => {}),
    mudarParaAdulto: vi.fn(async () => {}),
    definirPermissao: vi.fn(async () => {}),
  }
}

describe('chave fechada', () => {
  it('recusa tudo e não toca no banco', async () => {
    const r = repo({ aberto: false })
    for (const x of [await removerPessoa(r, g1.userId, fi.userId), await passarParaAdulto(r, g1.userId, fi.userId), await definirPermissao(r, g1.userId, ad.userId, true)]) {
      expect(x.ok).toBe(false)
    }
    expect(r.remover).not.toHaveBeenCalled()
    expect(await lerGestao(r)).toBeNull()
  })
})

describe('quem pode gerir', () => {
  it.each([
    ['sem família', null],
    ['adulto sem permissão', { casaId: 'c', papel: 'adulto' as const, podeGerir: false }],
    ['filho', { casaId: 'c', papel: 'filho' as const, podeGerir: false }],
    ['tablet', { casaId: 'c', papel: 'quadro' as const, podeGerir: false }],
  ])('recusa: %s', async (_n, ctx) => {
    const r = repo({ ctx })
    expect((await removerPessoa(r, g1.userId, fi.userId)).ok).toBe(false)
    expect(r.remover).not.toHaveBeenCalled()
    expect(await lerGestao(r)).toBeNull()
  })
})

describe('removerPessoa', () => {
  it('tira um filho', async () => {
    const r = repo()
    expect((await removerPessoa(r, g1.userId, fi.userId)).ok).toBe(true)
    expect(r.remover).toHaveBeenCalledWith('c', g1.userId, fi.userId, 'Léo')
  })
  it('não tira a si mesmo nem o último autorizado', async () => {
    const r = repo()
    expect((await removerPessoa(r, g1.userId, g1.userId)).ok).toBe(false)
    expect(r.remover).not.toHaveBeenCalled()
  })
  it('recusa quem não é da família ou id inválido', async () => {
    const r = repo()
    expect((await removerPessoa(r, g1.userId, U(99))).ok).toBe(false)
    expect((await removerPessoa(r, g1.userId, 'x')).ok).toBe(false)
  })
  it('traduz a recusa do banco', async () => {
    const r = repo()
    r.remover = vi.fn(async () => { throw new Error('Falha ao tirar a pessoa da família: A família precisa de pelo menos um adulto autorizado') })
    const x = await removerPessoa(r, g1.userId, fi.userId)
    expect(x).toEqual({ ok: false, erro: 'A família precisa de pelo menos um adulto autorizado.' })
  })
})

describe('passarParaAdulto', () => {
  it('passa um filho com 2º fator', async () => {
    const r = repo()
    expect((await passarParaAdulto(r, g1.userId, fi.userId)).ok).toBe(true)
    expect(r.mudarParaAdulto).toHaveBeenCalled()
  })
  it('exige o 2º fator já cadastrado', async () => {
    const r = repo({ mfa: false })
    expect((await passarParaAdulto(r, g1.userId, fi.userId)).ok).toBe(false)
    expect(r.mudarParaAdulto).not.toHaveBeenCalled()
  })
  it('recusa adulto e tablet', async () => {
    const r = repo()
    expect((await passarParaAdulto(r, g1.userId, ad.userId)).ok).toBe(false)
    expect((await passarParaAdulto(r, g1.userId, tab.userId)).ok).toBe(false)
  })
})

describe('definirPermissao', () => {
  it('dá e tira entre adultos', async () => {
    const r = repo()
    expect((await definirPermissao(r, g1.userId, ad.userId, true)).ok).toBe(true)
    expect(r.definirPermissao).toHaveBeenCalledWith('c', g1.userId, ad.userId, 'Caio', true)
  })
  it('não mexe na própria, em filho nem com valor torto', async () => {
    const r = repo()
    expect((await definirPermissao(r, g1.userId, g1.userId, false)).ok).toBe(false)
    expect((await definirPermissao(r, g1.userId, fi.userId, true)).ok).toBe(false)
    expect((await definirPermissao(r, g1.userId, ad.userId, 'sim')).ok).toBe(false)
    expect(r.definirPermissao).not.toHaveBeenCalled()
  })
  it('não grava quando já está assim', async () => {
    const r = repo()
    expect((await definirPermissao(r, g1.userId, ad.userId, false)).ok).toBe(true)
    expect(r.definirPermissao).not.toHaveBeenCalled()
  })
})

describe('filho dormente', () => {
  const dorm: MembroGestao = { userId: U(7), nome: 'Miguel', papel: 'filho', podeGerir: false, dormente: true }
  it('ao remover, apaga também o login bloqueado', async () => {
    const r = repo({ membros: [g1, dorm] })
    expect((await removerPessoa(r, g1.userId, dorm.userId)).ok).toBe(true)
    expect(r.apagarLogin).toHaveBeenCalledWith(dorm.userId)
  })
  it('filho com acesso mantém o login ao ser removido (como hoje)', async () => {
    const r = repo()
    expect((await removerPessoa(r, g1.userId, fi.userId)).ok).toBe(true)
    expect(r.apagarLogin).not.toHaveBeenCalled()
  })
  it('falha ao apagar o login não desfaz a remoção', async () => {
    const r = repo({ membros: [g1, dorm] })
    ;(r.apagarLogin as ReturnType<typeof vi.fn>).mockRejectedValueOnce(new Error('x'))
    expect((await removerPessoa(r, g1.userId, dorm.userId)).ok).toBe(true)
  })
  it('não passa a adulto antes de ter acesso', async () => {
    const r = repo({ membros: [g1, dorm] })
    expect((await passarParaAdulto(r, g1.userId, dorm.userId)).ok).toBe(false)
    expect(r.mudarParaAdulto).not.toHaveBeenCalled()
  })
})
