import { describe, expect, it, vi } from 'vitest'
import {
  ERRO_CONEXAO_LIMITE,
  ERRO_CONEXAO_NAO_ACHEI,
  ERRO_CONEXAO_PEDIDO,
  ERRO_CONEXAO_RETORNO,
  ERRO_CONEXAO_SEM_FAMILIA,
  ERRO_CONEXAO_SEM_PERMISSAO,
  aprovarConsentimento,
  carregarConsentimento,
  desligarConexao,
  listarConexoes,
  recusarConsentimento,
  type ConexoesRepo,
  type DetalhesDoPedido,
  type LinhaDaConexao,
  type OAuthDoUsuario,
  type Pedido,
} from './conexoes-mcp'

const EU = '11111111-1111-4111-8111-111111111111'
const CASA = '22222222-2222-4222-8222-222222222222'
const CLIENTE = '33333333-3333-4333-8333-333333333333'
const AUT = 'autorizacao-123456'
const RETORNO = 'https://claude.ai/api/mcp/auth_callback'
const AGORA = new Date('2026-12-28T12:00:00Z')
const p: Pedido = { userId: EU, nivel: 'aal2', agora: AGORA }

const linha = (l: Partial<LinhaDaConexao> = {}): LinhaDaConexao => ({
  id: '44444444-4444-4444-8444-444444444444',
  userId: EU,
  casaId: CASA,
  clientId: CLIENTE,
  nomeDoCliente: 'Claude',
  hostDoRetorno: 'claude.ai',
  permissao: 'leitura',
  criadaEm: '2026-12-28T10:00:00Z',
  ultimoUsoEm: null,
  desligadaEm: null,
  ...l,
})

function montar(o: { papel?: 'adulto' | 'filho' | null; casa?: string | null; meta?: Record<string, unknown> | null; ativa?: LinhaDaConexao | null; ativas?: LinhaDaConexao[]; detalhes?: DetalhesDoPedido | null; urlAprovada?: string | null; revoga?: boolean; criarFalha?: boolean } = {}) {
  const repo: ConexoesRepo = {
    ativaDe: vi.fn(async () => o.ativa ?? null),
    porId: vi.fn(async () => o.ativa ?? null),
    ativasDe: vi.fn(async () => o.ativas ?? []),
    criar: vi.fn(async () => {
      if (o.criarFalha) throw new Error('banco fora')
    }),
    atualizar: vi.fn(async () => {}),
    marcarDesligada: vi.fn(async () => {}),
    apagarDesligadasAntes: vi.fn(async () => {}),
    papel: vi.fn(async () => (o.papel === undefined ? 'adulto' : o.papel)),
    casaFamiliaDoAdulto: vi.fn(async () => (o.casa === undefined ? CASA : o.casa)),
    metadadosDaConta: vi.fn(async () => (o.meta === undefined ? { termos_aceitos: 'atual' } : o.meta)),
    contarChamada: vi.fn(async () => 1),
    gravarUso: vi.fn(async () => {}),
  }
  const detalhes: DetalhesDoPedido | null = o.detalhes === undefined ? { tipo: 'pedido', authorizationId: AUT, clientId: CLIENTE, nome: 'Claude', redirectUri: RETORNO } : o.detalhes
  const oauth: OAuthDoUsuario = {
    detalhes: vi.fn(async () => detalhes),
    aprovar: vi.fn(async () => (o.urlAprovada === undefined ? `${RETORNO}?code=abc&state=x` : o.urlAprovada)),
    recusar: vi.fn(async () => `${RETORNO}?error=access_denied`),
    revogar: vi.fn(async () => o.revoga ?? true),
  }
  return { repo, oauth }
}

vi.mock('./chaves-muse', () => ({ contaPodeUsarMuse: (m: Record<string, unknown> | null) => !!m && m.bloqueada !== true }))

describe('carregar o consentimento', () => {
  it('mostra quem pede e para onde volta', async () => {
    const dep = montar()
    expect(await carregarConsentimento(dep, p, AUT)).toEqual({ tipo: 'pedido', authorizationId: AUT, cliente: 'Claude', host: 'claude.ai', aviso: null, reconectando: false })
  })
  it('marca quando é o mesmo cliente de novo', async () => {
    expect(await carregarConsentimento(montar({ ativa: linha() }), p, AUT)).toMatchObject({ reconectando: true })
  })
  it('sem código, filho, conta bloqueada ou sem casa: recusa sem perguntar ao Supabase', async () => {
    for (const [dep, ped, erro] of [
      [montar(), { ...p, nivel: 'aal1' as const }, ERRO_CONEXAO_SEM_PERMISSAO],
      [montar({ papel: 'filho' }), p, ERRO_CONEXAO_SEM_PERMISSAO],
      [montar({ meta: { bloqueada: true } }), p, ERRO_CONEXAO_SEM_PERMISSAO],
      [montar({ casa: null }), p, ERRO_CONEXAO_SEM_FAMILIA],
    ] as const) {
      expect(await carregarConsentimento(dep, ped, AUT)).toEqual({ tipo: 'erro', erro })
      expect(dep.oauth.detalhes).not.toHaveBeenCalled()
    }
  })
  it('id ruim ou pedido que não existe', async () => {
    expect(await carregarConsentimento(montar(), p, 'x')).toEqual({ tipo: 'erro', erro: ERRO_CONEXAO_PEDIDO })
    expect(await carregarConsentimento(montar({ detalhes: null }), p, AUT)).toEqual({ tipo: 'erro', erro: ERRO_CONEXAO_PEDIDO })
  })
  it('endereço de volta inseguro é recusado', async () => {
    const dep = montar({ detalhes: { tipo: 'pedido', authorizationId: AUT, clientId: CLIENTE, nome: 'X', redirectUri: 'http://mal.example/cb' } })
    expect(await carregarConsentimento(dep, p, AUT)).toEqual({ tipo: 'erro', erro: ERRO_CONEXAO_RETORNO })
  })
  it('já aprovado: segue para o endereço só se for seguro', async () => {
    expect(await carregarConsentimento(montar({ detalhes: { tipo: 'ja-aprovado', url: `${RETORNO}?code=1` } }), p, AUT)).toEqual({ tipo: 'redirecionar', url: `${RETORNO}?code=1` })
    expect(await carregarConsentimento(montar({ detalhes: { tipo: 'ja-aprovado', url: 'javascript:alert(1)' } }), p, AUT)).toEqual({ tipo: 'erro', erro: ERRO_CONEXAO_RETORNO })
  })
  it('nome que se diz Claude e volta para outro lugar ganha aviso', async () => {
    const dep = montar({ detalhes: { tipo: 'pedido', authorizationId: AUT, clientId: CLIENTE, nome: 'Claude', redirectUri: 'https://mal.example/cb' } })
    expect(await carregarConsentimento(dep, p, AUT)).toMatchObject({ tipo: 'pedido', host: 'mal.example', aviso: expect.stringContaining('mal.example') })
  })
})

describe('aprovar', () => {
  it('aprova e guarda a conexão com a permissão escolhida', async () => {
    const dep = montar()
    expect(await aprovarConsentimento(dep, p, AUT, 'leitura_e_escrita')).toEqual({ ok: true, url: `${RETORNO}?code=abc&state=x` })
    expect(dep.repo.criar).toHaveBeenCalledWith({ userId: EU, casaId: CASA, clientId: CLIENTE, nomeDoCliente: 'Claude', hostDoRetorno: 'claude.ai', permissao: 'leitura_e_escrita' })
  })
  it('permissão estranha vira leitura', async () => {
    const dep = montar()
    await aprovarConsentimento(dep, p, AUT, 'tudo')
    expect(dep.repo.criar).toHaveBeenCalledWith(expect.objectContaining({ permissao: 'leitura' }))
  })
  it('reconectar o mesmo cliente atualiza a conexão, sem contar no limite', async () => {
    const cheias = Array.from({ length: 5 }, (_, i) => linha({ id: `0000000${i}-0000-4000-8000-000000000000` }))
    const dep = montar({ ativa: linha(), ativas: cheias })
    expect((await aprovarConsentimento(dep, p, AUT, 'leitura')).ok).toBe(true)
    expect(dep.repo.atualizar).toHaveBeenCalled()
    expect(dep.repo.criar).not.toHaveBeenCalled()
  })
  it('cliente novo com 5 ativas: recusa antes de aprovar', async () => {
    const dep = montar({ ativas: Array.from({ length: 5 }, () => linha({ clientId: 'outro' })) })
    expect(await aprovarConsentimento(dep, p, AUT, 'leitura')).toEqual({ ok: false, erro: ERRO_CONEXAO_LIMITE })
    expect(dep.oauth.aprovar).not.toHaveBeenCalled()
  })
  it('sem permissão de pessoa não aprova', async () => {
    const dep = montar({ papel: 'filho' })
    expect(await aprovarConsentimento(dep, p, AUT, 'leitura')).toEqual({ ok: false, erro: ERRO_CONEXAO_SEM_PERMISSAO })
    expect(dep.oauth.aprovar).not.toHaveBeenCalled()
  })
  it('pedido já aprovado, sumido ou com cliente estranho não aprova', async () => {
    expect(await aprovarConsentimento(montar({ detalhes: { tipo: 'ja-aprovado', url: RETORNO } }), p, AUT, 'leitura')).toEqual({ ok: false, erro: ERRO_CONEXAO_PEDIDO })
    expect(await aprovarConsentimento(montar({ detalhes: null }), p, AUT, 'leitura')).toEqual({ ok: false, erro: ERRO_CONEXAO_PEDIDO })
    expect(await aprovarConsentimento(montar({ detalhes: { tipo: 'pedido', authorizationId: AUT, clientId: 'nao-uuid', nome: 'X', redirectUri: RETORNO } }), p, AUT, 'leitura')).toEqual({ ok: false, erro: ERRO_CONEXAO_PEDIDO })
  })
  it('endereço final diferente do registrado: desfaz a aprovação', async () => {
    const dep = montar({ urlAprovada: 'https://mal.example/cb?code=abc' })
    expect(await aprovarConsentimento(dep, p, AUT, 'leitura')).toEqual({ ok: false, erro: ERRO_CONEXAO_RETORNO })
    expect(dep.oauth.revogar).toHaveBeenCalledWith(CLIENTE)
    expect(dep.repo.criar).not.toHaveBeenCalled()
  })
  it('falha ao guardar: desfaz a aprovação e deixa o erro subir', async () => {
    const dep = montar({ criarFalha: true })
    await expect(aprovarConsentimento(dep, p, AUT, 'leitura')).rejects.toThrow('banco fora')
    expect(dep.oauth.revogar).toHaveBeenCalledWith(CLIENTE)
  })
})

describe('recusar', () => {
  it('recusa e devolve o endereço com o erro', async () => {
    expect(await recusarConsentimento(montar(), p, AUT)).toEqual({ ok: true, url: `${RETORNO}?error=access_denied` })
  })
  it('id ruim não chama o Supabase', async () => {
    const dep = montar()
    expect(await recusarConsentimento(dep, p, '../x')).toEqual({ ok: false, erro: ERRO_CONEXAO_PEDIDO })
    expect(dep.oauth.recusar).not.toHaveBeenCalled()
  })
})

describe('listar e desligar', () => {
  it('lista só as ativas, sem ids de pessoa', async () => {
    const r = await listarConexoes(montar({ ativas: [linha()] }).repo, p)
    expect(r).toEqual({ ok: true, conexoes: [{ id: linha().id, cliente: 'Claude', host: 'claude.ai', permissao: 'leitura', criadaEm: linha().criadaEm, ultimoUsoEm: null }] })
  })
  it('desliga: revoga no Supabase e depois marca', async () => {
    const dep = montar({ ativa: linha() })
    expect(await desligarConexao(dep, p, linha().id)).toEqual({ ok: true })
    expect(dep.oauth.revogar).toHaveBeenCalledWith(CLIENTE)
    expect(dep.repo.marcarDesligada).toHaveBeenCalledWith(linha().id, AGORA.toISOString())
  })
  it('se revogar falha, não marca', async () => {
    const dep = montar({ ativa: linha(), revoga: false })
    expect((await desligarConexao(dep, p, linha().id)).ok).toBe(false)
    expect(dep.repo.marcarDesligada).not.toHaveBeenCalled()
  })
  it('conexão de outra pessoa, já desligada ou id ruim: não acha', async () => {
    expect(await desligarConexao(montar({ ativa: linha({ userId: 'outra' }) }), p, linha().id)).toEqual({ ok: false, erro: ERRO_CONEXAO_NAO_ACHEI })
    expect(await desligarConexao(montar({ ativa: linha({ desligadaEm: '2026-12-01T00:00:00Z' }) }), p, linha().id)).toEqual({ ok: false, erro: ERRO_CONEXAO_NAO_ACHEI })
    expect(await desligarConexao(montar(), p, 'x')).toEqual({ ok: false, erro: ERRO_CONEXAO_NAO_ACHEI })
  })
  it('sem o código não desliga', async () => {
    expect(await desligarConexao(montar({ ativa: linha() }), { ...p, nivel: 'aal1' }, linha().id)).toEqual({ ok: false, erro: ERRO_CONEXAO_SEM_PERMISSAO })
  })
})
