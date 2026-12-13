import { describe, expect, it, vi } from 'vitest'
import { gerarChave } from '@/lib/muse/chave'
import { VERSAO_DOCUMENTOS } from '@/lib/legal/versoes'
import type { ChavesRepo, LinhaDaChave } from './chaves-muse'
import { MAX_CORPO_BYTES, pedidoInvalido, responderMuse, responderPedido } from './muse-rotas'

const AGORA = new Date('2026-12-12T12:00:00Z')
const g = gerarChave(new Uint8Array(32).fill(4))

function repoCom(o: { contagem?: number; falhaContagem?: boolean; chaveValida?: boolean; escopo?: 'leitura' | 'agenda' } = {}) {
  const linha: LinhaDaChave = { id: 'k1', userId: 'celio', casaId: 'casa', nome: 'Muse', prefixo: g.prefixo, hash: g.hash, escopo: o.escopo ?? 'leitura', criadaEm: AGORA.toISOString(), expiraEm: '2027-01-01T00:00:00Z', ultimoUsoEm: AGORA.toISOString(), revogadaEm: null }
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
    expect(ler).toHaveBeenCalledWith({ userId: 'celio', casaId: 'casa', chaveId: 'k1', escopo: 'leitura' }, expect.any(URLSearchParams), AGORA, null)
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

describe('rotas de pedido (escopo e corpo)', () => {
  const post = (corpo: string, cabecalho = `Bearer ${g.chave}`) => new Request('https://x.test/api/muse/agenda/pedidos', { method: 'POST', body: corpo, headers: { authorization: cabecalho } })
  const opcoes = { exigeAgenda: true, comCorpo: true }
  it('chave só de leitura = 403 chave-sem-escopo, e a leitura nem roda', async () => {
    const ler = vi.fn(async () => [])
    const r = await responderMuse(post('{}'), dep(repoCom({ escopo: 'leitura' })), ler, opcoes)
    expect(r.status).toBe(403)
    expect(await r.json()).toEqual({ erro: 'chave-sem-escopo' })
    expect(ler).not.toHaveBeenCalled()
  })
  it('chave com escopo agenda passa e a leitura recebe o corpo já convertido', async () => {
    const ler = vi.fn(async () => ({ ok: true }))
    const r = await responderMuse(post('{"titulo":"Dentista"}'), dep(repoCom({ escopo: 'agenda' })), ler, opcoes)
    expect(r.status).toBe(200)
    expect((ler.mock.calls[0] as unknown[])[3]).toEqual({ titulo: 'Dentista' })
    expect((ler.mock.calls[0] as unknown[])[0]).toMatchObject({ escopo: 'agenda', chaveId: 'k1' })
  })
  it('corpo vazio, que não é JSON ou grande demais = 400, sem chamar a leitura', async () => {
    const ler = vi.fn(async () => ({ ok: true }))
    for (const corpo of ['', 'isto nao e json', '{"titulo":', JSON.stringify({ titulo: 'x'.repeat(MAX_CORPO_BYTES) })]) {
      const r = await responderMuse(post(corpo), dep(repoCom({ escopo: 'agenda' })), ler, opcoes)
      expect(r.status).toBe(400)
      expect(await r.json()).toEqual({ erro: 'pedido-invalido' })
    }
    expect(ler).not.toHaveBeenCalled()
  })
  it('sem chave ou com chave errada nas rotas de pedido = 401 e 403 como nas outras', async () => {
    const ler = vi.fn(async () => ({}))
    expect((await responderMuse(new Request('https://x.test/x', { method: 'POST', body: '{}' }), dep(repoCom({ escopo: 'agenda' })), ler, opcoes)).status).toBe(401)
    expect((await responderMuse(post('{}', 'Bearer lixo'), dep(repoCom({ escopo: 'agenda' })), ler, opcoes)).status).toBe(403)
    expect(ler).not.toHaveBeenCalled()
  })
  it('o limite por minuto vale também para as rotas de pedido', async () => {
    const ler = vi.fn(async () => ({}))
    const r = await responderMuse(post('{}'), dep(repoCom({ escopo: 'agenda', contagem: 61 })), ler, opcoes)
    expect(r.status).toBe(429)
    expect(ler).not.toHaveBeenCalled()
  })
  it('rota de leitura comum continua aceitando chave só de leitura (sem exigir escopo)', async () => {
    const r = await responderMuse(pedido(`Bearer ${g.chave}`), dep(repoCom({ escopo: 'leitura' })), async () => [])
    expect(r.status).toBe(200)
  })
})

describe('responderPedido', () => {
  it('201 quando criou, 200 quando devolve o existente', async () => {
    const criado = responderPedido({ ok: true, criado: true, pedido: { id: 'p1' } })
    expect(criado.status).toBe(201)
    expect(await criado.json()).toEqual({ id: 'p1' })
    expect(responderPedido({ ok: true, criado: false, pedido: { id: 'p1' } }).status).toBe(200)
  })
  it('erros com código curto, e o detalhe só quando existe; nunca sem cache', async () => {
    const a = responderPedido({ ok: false, status: 400, erro: 'pedido-invalido', detalhe: 'O dia do compromisso já passou.' })
    expect(a.status).toBe(400)
    expect(a.headers.get('cache-control')).toBe('no-store')
    expect(await a.json()).toEqual({ erro: 'pedido-invalido', detalhe: 'O dia do compromisso já passou.' })
    const b = responderPedido({ ok: false, status: 404, erro: 'nao-encontrado' })
    expect(await b.json()).toEqual({ erro: 'nao-encontrado' })
  })
})

