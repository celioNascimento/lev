import { headers } from 'next/headers'
import { diaDeHoje } from '@/lib/financas/periodo'
import { MAX_CORPO_BYTES, erro, ERRO_PEDIDO } from '@/lib/mcp/protocolo'
import { baseDoLevia, cabecalhoDoDesafio, tokenDoCabecalho } from '@/lib/mcp/recurso'
import { criarClienteAdmin } from '@/lib/supabase/admin'
import { criarConexoesRepo } from '@/services/conexoes-mcp-repo'
import { autenticarNoMcp } from '@/services/mcp-acesso'
import { FERRAMENTAS_PRONTAS, executarFerramenta } from '@/services/mcp-ferramentas'
import { responderMcp } from '@/services/mcp-servidor'
import { criarVerificador } from '@/services/mcp-verificador'

// O servidor MCP do Levia (docs/passagem-mcp.md, PRs 3 e 4): o Claude manda cada mensagem num POST, com o token OAuth no cabeçalho.
// Sem sessão e sem streaming: cada POST recebe um JSON. GET e DELETE não são usados. Fica fora da barreira de login
// (lib/auth/rotas.ts): a rota se protege sozinha pelo token e pela conexão guardada.

export const maxDuration = 30
const SEM_CACHE = { 'Cache-Control': 'no-store' }

async function base(): Promise<string | null> {
  const h = await headers()
  return baseDoLevia(process.env, { host: h.get('x-forwarded-host') ?? h.get('host'), proto: h.get('x-forwarded-proto') })
}

const jsonRpc = (corpo: unknown, status = 200, extra: Record<string, string> = {}) => Response.json(corpo, { status, headers: { ...SEM_CACHE, ...extra } })

export async function POST(request: Request) {
  const endereco = await base()
  if (!endereco) return jsonRpc(erro(null, ERRO_PEDIDO, 'Endereço do Levia não configurado.'), 500)

  const token = tokenDoCabecalho(request.headers.get('authorization'))
  // Sem token: 401 com o endereço do documento do recurso, para o Claude começar o login.
  if (!token) return jsonRpc(erro(null, ERRO_PEDIDO, 'Entre no Levia pelo Claude.'), 401, { 'WWW-Authenticate': cabecalhoDoDesafio(endereco) })

  const admin = criarClienteAdmin()
  const repo = criarConexoesRepo(admin)
  const acesso = await autenticarNoMcp({ verificador: criarVerificador(admin), repo }, token, new Date())
  if (!acesso.ok) {
    const extra: Record<string, string> = acesso.status === 401 ? { 'WWW-Authenticate': cabecalhoDoDesafio(endereco, 'invalid_token') } : acesso.status === 429 ? { 'Retry-After': '60' } : {}
    return jsonRpc(erro(null, ERRO_PEDIDO, acesso.texto), acesso.status, extra)
  }

  const texto = await request.text()
  if (!texto || new TextEncoder().encode(texto).length > MAX_CORPO_BYTES) return jsonRpc(erro(null, ERRO_PEDIDO, 'Pedido vazio ou grande demais.'), 400)

  const hoje = diaDeHoje()
  const resposta = await responderMcp(texto, acesso.ctx, {
    prontas: FERRAMENTAS_PRONTAS,
    // Qual versão do Levia está no ar (o commit da Vercel), como em /versao.
    versaoDoApp: process.env.VERCEL_GIT_COMMIT_SHA?.slice(0, 7) || 'dev',
    executar: (nome, ctx, entrada) => executarFerramenta(admin, nome, ctx, entrada, hoje, new Date()),
  })
  return resposta === null ? new Response(null, { status: 202, headers: SEM_CACHE }) : jsonRpc(resposta)
}

// O Levia não abre canal de eventos (GET) nem guarda sessão (DELETE).
export function GET() {
  return new Response(null, { status: 405, headers: { Allow: 'POST', ...SEM_CACHE } })
}

export function DELETE() {
  return new Response(null, { status: 405, headers: { Allow: 'POST', ...SEM_CACHE } })
}
