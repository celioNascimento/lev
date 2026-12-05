import { afterEach, describe, expect, it, vi } from 'vitest'
import { GET } from './route'

afterEach(() => vi.unstubAllEnvs())

describe('GET /versao', () => {
  it('mostra o commit em 7 letras, o ramo e o ambiente da Vercel', async () => {
    vi.stubEnv('VERCEL_GIT_COMMIT_SHA', 'ab84871c0ffee0000000000000000000000000aa')
    vi.stubEnv('VERCEL_GIT_COMMIT_REF', 'main')
    vi.stubEnv('VERCEL_ENV', 'production')
    const r = GET()
    expect(await r.json()).toEqual({ commit: 'ab84871', ramo: 'main', ambiente: 'production' })
    expect(r.headers.get('Cache-Control')).toBe('no-store')
  })
  it('fora da Vercel, devolve nulos (sem erro)', async () => {
    vi.stubEnv('VERCEL_GIT_COMMIT_SHA', '')
    vi.stubEnv('VERCEL_GIT_COMMIT_REF', '')
    vi.stubEnv('VERCEL_ENV', '')
    const dados = await GET().json()
    expect(dados.commit).toBeNull()
  })
})
