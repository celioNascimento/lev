import { describe, expect, it, vi } from 'vitest'
import { gerarChave } from '@/lib/muse/chave'
import { VERSAO_DOCUMENTOS } from '@/lib/legal/versoes'
import type { ChavesRepo, LinhaDaChave } from './chaves-muse'
import { pedidoInvalido, responderMuse } from './muse-rotas'

const AGORA = new Date('2026-12-12T12:00:00Z')
const g = gerarChave(new Uint8Array(32).fill(4))

function repoCom(o: { contagem?: number; falhaContagem?: boolean; chaveValida?: boolean } = {}) {
  const linha: LinhaDaChave = { id: 'k1', userId: 'celio', casaId: 'casa', nome: 'Muse', prefixo: g.prefixo, hash: g.hash, criadaEm: AGORA.toISOString(), expiraEm: '2027-01-01T00:00:00Z', ultimoUsoEm: AGORA.toISOString(), revogadaEm: null }
  const repo: ChavesRepo = {
    porHash: async (h) => (o.chaveValida === false ? null : h === g.hash ? linha : null),
    porId: async () => linha,
    deUsuario: async () => [linha],
    criar: async () => {},
    gravarUso: async () => {},
    marcarRevogada: async () => {},
    apagarAntigas: async () => {},
    papel: async () => 'adulto',
    casaFamiliaDoAdulto: async () => 'casa',
    metadadosDaConta: async () => ({ aceite_versao: VERSAO_DOCUMENTOS }),
    contarPedido: async () => {
      if (o.falhaContagem) throw new Error('banco fora do ar')
      return o.contagem ?? 1
    },
  }
  return repo
}
const pedido = (cabecalho?: string, url = 'https://x.test/api/muse/agenda?dias=3') => new Request(url, { headers: cabecalho ? { authorization: cabecalho } : {} })
const dep = (repo: ChavesRepo) => ({ repo, agora: () => AGORA })

describe('responderMuse', () => {
  it('chave certa: lê com a pessoa e a casa da chave e responde sem cache', async () => {
    const ler = vi.fn(async () => [{ id: 'x' }])
    const r = await responderMuse(pedido(`Bearer ${g.chave}`), dep(repoCom()), ler)
    expect(r.status).toBe(200)
    expect(r.headers.get('cache-control')).toBe('no-store')
    expect(await r.json()).toEqual([{ id: 'x' }])
    expect(ler).toHaveBeenCalledWith({ userId: 'celio', casaId: 'casa' }, expect.any(URLSearchParams), AGORA)
    expect((ler.mock.calls[0] as unknown[])[2]).toBe(AGORA)
  })
  it('sem cabeçalho = 401; chave errada = 403; e a leitura nem roda', async () => {
    const ler = vi.fn(async () => [])
    const a = await responderMuse(pedido(), dep(repoCom()), ler)
    expect(a.status).toBe(401)
    expect(await a.json()).toEqual({ erro: 'sem-chave' })
    const b = await responderMuse(pedido('Bearer lixo'), dep(repoCom()), ler)
    expect(b.status).toBe(403)
    const c = await responderMuse(pedido(`Bearer ${g.chave}`), dep(repoCom({ chaveValida: false })), ler)
    expect(c.status).toBe(403)
    expect(ler).not.toHaveBeenCalled()
  })
  it('a chave na URL não vale (só no cabeçalho)', async () => {
    const ler = vi.fn(async () => [])
    const r = await responderMuse(pedido(undefined, `https://x.test/api/muse/agenda?chave=${g.chave}`), dep(repoCom()), ler)
    expect(r.status).toBe(401)
    expect(ler).not.toHaveBeenCalled()
  })
  it('o 61º pedido do minuto = 429 com Retry-After, sem ler nada', async () => {
    const ler = vi.fn(async () => [])
    const ok = await responderMuse(pedido(`Bearer ${g.chave}`), dep(repoCom({ contagem: 60 })), ler)
    expect(ok.status).toBe(200)
    const r = await responderMuse(pedido(`Bearer ${g.chave}`), dep(repoCom({ contagem: 61 })), ler)
    expect(r.status).toBe(429)
    expect(r.headers.get('retry-after')).toBe('60')
    expect(await r.json()).toEqual({ erro: 'muitos-pedidos' })
    expect(ler).toHaveBeenCalledTimes(1)
  })
  it('falha do contador ou da leitura = 500 sem dado e sem texto do erro', async () => {
    const a = await responderMuse(pedido(`Bearer ${g.chave}`), dep(repoCom({ falhaContagem: true })), async () => [])
    expect(a.status).toBe(500)
    const erro = vi.spyOn(console, 'error').mockImplementation(() => {})
    const b = await responderMuse(pedido(`Bearer ${g.chave}`), dep(repoCom()), async () => {
      throw new Error('tabela x: detalhe secreto')
    })
    expect(b.status).toBe(500)
    expect(await b.json()).toEqual({ erro: 'falha-interna' })
    erro.mockRestore()
  })
  it('a leitura pode recusar o pedido (400)', async () => {
    const r = await responderMuse(pedido(`Bearer ${g.chave}`), dep(repoCom()), async () => pedidoInvalido())
    expect(r.status).toBe(400)
    expect(await r.json()).toEqual({ erro: 'pedido-invalido' })
  })
})
