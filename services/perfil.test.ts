import { describe, expect, it, vi } from 'vitest'
import { precisaDoNome, salvarMeuNome, type PerfilRepo } from './perfil'

function repo(o: Partial<PerfilRepo> = {}) {
  return { nome: vi.fn(async () => null as string | null | undefined), salvarNome: vi.fn(async () => {}), ...o } as PerfilRepo & { nome: ReturnType<typeof vi.fn>; salvarNome: ReturnType<typeof vi.fn> }
}

describe('salvarMeuNome', () => {
  it('grava o nome já limpo', async () => {
    const r = repo()
    expect(await salvarMeuNome(r, { nome: '  Giselle  ' })).toEqual({ ok: true })
    expect(r.salvarNome).toHaveBeenCalledWith('Giselle')
  })
  it('nome inválido volta o aviso e não grava', async () => {
    const r = repo()
    const resp = await salvarMeuNome(r, { nome: '   ' })
    expect(resp.ok).toBe(false)
    expect(r.salvarNome).not.toHaveBeenCalled()
  })
  it('falha do banco vira mensagem genérica, sem detalhe interno', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    const r = repo({ salvarNome: vi.fn(async () => { throw new Error('permission denied for table perfis_pessoa') }) })
    expect(await salvarMeuNome(r, { nome: 'Ana' })).toEqual({ ok: false, erro: 'Não foi possível salvar agora. Tente de novo em instantes.' })
  })
})

describe('precisaDoNome', () => {
  it('pede quando a pessoa ainda não escolheu (null)', async () => {
    expect(await precisaDoNome(repo())).toBe(true)
  })
  it('não pede quando já tem nome', async () => {
    expect(await precisaDoNome(repo({ nome: vi.fn(async () => 'Célio') }))).toBe(false)
  })
  it('não pede (nem tranca ninguém) quando a tabela ainda não existe no banco', async () => {
    expect(await precisaDoNome(repo({ nome: vi.fn(async () => undefined) }))).toBe(false)
  })
  it('não pede quando a leitura falha', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    expect(await precisaDoNome(repo({ nome: vi.fn(async () => { throw new Error('boom') }) }))).toBe(false)
  })
})
