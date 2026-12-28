import { describe, expect, it, vi } from 'vitest'
import { MARCA_DO_ACEITE } from '@/lib/legal/aceite'
import { VERSAO_DOCUMENTOS } from '@/lib/legal/versoes'
import type { ConexoesRepo, LinhaDaConexao } from './conexoes-mcp'
import { TEXTO_FALHA, TEXTO_MUITAS_CHAMADAS, TEXTO_TOKEN_INVALIDO, autenticarNoMcp, type ClaimsDoToken } from './mcp-acesso'

const EU = '11111111-1111-4111-8111-111111111111'
const CASA = '22222222-2222-4222-8222-222222222222'
const CLIENTE = '33333333-3333-4333-8333-333333333333'
const CONEXAO = '44444444-4444-4444-8444-444444444444'
const AGORA = new Date('2026-12-28T15:00:00Z')
const EM_DIA = { [MARCA_DO_ACEITE]: VERSAO_DOCUMENTOS }

const conexao = (l: Partial<LinhaDaConexao> = {}): LinhaDaConexao => ({ id: CONEXAO, userId: EU, casaId: CASA, clientId: CLIENTE, nomeDoCliente: 'Claude', hostDoRetorno: 'claude.ai', permissao: 'leitura_e_escrita', criadaEm: '2026-12-28T10:00:00Z', ultimoUsoEm: null, desligadaEm: null, ...l })

function montar(o: { claims?: ClaimsDoToken | null; ativa?: LinhaDaConexao | null; papel?: 'adulto' | 'filho' | null; casa?: string | null; meta?: Record<string, unknown> | null; total?: number; quebra?: boolean } = {}) {
  const repo = {
    ativaDe: vi.fn(async () => {
      if (o.quebra) throw new Error('banco fora')
      return o.ativa === undefined ? conexao() : o.ativa
    }),
    papel: vi.fn(async () => (o.papel === undefined ? 'adulto' : o.papel)),
    casaFamiliaDoAdulto: vi.fn(async () => (o.casa === undefined ? CASA : o.casa)),
    metadadosDaConta: vi.fn(async () => (o.meta === undefined ? EM_DIA : o.meta)),
    contarChamada: vi.fn(async () => o.total ?? 1),
    gravarUso: vi.fn(async () => {}),
  } as unknown as ConexoesRepo & { gravarUso: ReturnType<typeof vi.fn>; contarChamada: ReturnType<typeof vi.fn> }
  const verificador = { claims: vi.fn(async () => (o.claims === undefined ? { sub: EU, clientId: CLIENTE } : o.claims)) }
  return { repo, verificador }
}

describe('autenticar no MCP', () => {
  it('token de aplicativo conectado, adulto em dia: atende com a permissão da conexão', async () => {
    const dep = montar()
    expect(await autenticarNoMcp(dep, 'token', AGORA)).toEqual({ ok: true, ctx: { userId: EU, casaId: CASA, conexaoId: CONEXAO, permissao: 'leitura_e_escrita' } })
    expect(dep.repo.gravarUso).toHaveBeenCalledWith(CONEXAO, AGORA.toISOString())
  })
  it('token ruim, vencido ou de sessão do app (sem client_id): 401', async () => {
    for (const claims of [null, { sub: EU, clientId: null }, { sub: 'x', clientId: CLIENTE }]) {
      expect(await autenticarNoMcp(montar({ claims }), 'token', AGORA)).toEqual({ ok: false, status: 401, texto: TEXTO_TOKEN_INVALIDO })
    }
  })
  it('sem conexão ativa (desligada ou nunca aprovada): 403', async () => {
    expect(await autenticarNoMcp(montar({ ativa: null }), 'token', AGORA)).toMatchObject({ ok: false, status: 403, texto: expect.stringContaining('desligada') })
  })
  it('deixou de ser adulto, virou tablet ou mudou de casa: 403', async () => {
    expect(await autenticarNoMcp(montar({ papel: 'filho' }), 't', AGORA)).toMatchObject({ ok: false, status: 403 })
    expect(await autenticarNoMcp(montar({ meta: { ...EM_DIA, tablet: true } }), 't', AGORA)).toMatchObject({ ok: false, status: 403 })
    expect(await autenticarNoMcp(montar({ casa: 'outra' }), 't', AGORA)).toMatchObject({ ok: false, status: 403 })
    expect(await autenticarNoMcp(montar({ casa: null }), 't', AGORA)).toMatchObject({ ok: false, status: 403 })
  })
  it('termos novos, exclusão agendada ou conta sumida: 403', async () => {
    expect(await autenticarNoMcp(montar({ meta: {} }), 't', AGORA)).toMatchObject({ ok: false, status: 403 })
    expect(await autenticarNoMcp(montar({ meta: { ...EM_DIA, exclusao_agendada_em: '2026-12-01' } }), 't', AGORA)).toMatchObject({ ok: false, status: 403 })
    expect(await autenticarNoMcp(montar({ meta: null }), 't', AGORA)).toMatchObject({ ok: false, status: 403 })
  })
  it('mais de 60 chamadas no minuto: 429', async () => {
    expect(await autenticarNoMcp(montar({ total: 61 }), 't', AGORA)).toEqual({ ok: false, status: 429, texto: TEXTO_MUITAS_CHAMADAS })
  })
  it('uso gravado há menos de 10 minutos não é regravado', async () => {
    const dep = montar({ ativa: conexao({ ultimoUsoEm: '2026-12-28T14:55:00Z' }) })
    await autenticarNoMcp(dep, 't', AGORA)
    expect(dep.repo.gravarUso).not.toHaveBeenCalled()
  })
  it('falha do banco: 500 sem detalhe', async () => {
    expect(await autenticarNoMcp(montar({ quebra: true }), 't', AGORA)).toEqual({ ok: false, status: 500, texto: TEXTO_FALHA })
  })
  it('permissão estranha guardada vira leitura', async () => {
    const r = await autenticarNoMcp(montar({ ativa: conexao({ permissao: 'tudo' as never }) }), 't', AGORA)
    expect(r.ok && r.ctx.permissao).toBe('leitura')
  })
})
