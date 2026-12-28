'use server'

import { pedidoDaSessao } from '@/lib/mcp/sessao-do-pedido'
import { criarClienteAdmin } from '@/lib/supabase/admin'
import { criarClienteServidor } from '@/lib/supabase/server'
import { ERRO_CONEXAO_FALHA, aprovarConsentimento, recusarConsentimento } from '@/services/conexoes-mcp'
import { criarConexoesRepo, criarOAuthDoUsuario } from '@/services/conexoes-mcp-repo'

// Aprovar ou recusar o pedido de conexão (docs/passagem-mcp.md, PR 2). Da tela só chegam o id do pedido e a permissão escolhida;
// quem pede, o cliente e o endereço de volta vêm da sessão e do Supabase. A resposta traz o endereço para onde o navegador segue.

export type RespostaDoConsentimento = { ok: true; url: string } | { ok: false; erro: string }

const SEM_LOGIN = 'Entre no Levia de novo para continuar.'

async function dependencias() {
  return { repo: criarConexoesRepo(criarClienteAdmin()), oauth: criarOAuthDoUsuario(await criarClienteServidor()) }
}

export async function aprovarConsentimentoAcao(authorizationId: unknown, permissao: unknown): Promise<RespostaDoConsentimento> {
  try {
    const p = await pedidoDaSessao()
    if (!p) return { ok: false, erro: SEM_LOGIN }
    return await aprovarConsentimento(await dependencias(), p, authorizationId, permissao)
  } catch (e) {
    console.error('Falha ao aprovar a conexão:', e instanceof Error ? e.message : 'erro desconhecido')
    return { ok: false, erro: ERRO_CONEXAO_FALHA }
  }
}

export async function recusarConsentimentoAcao(authorizationId: unknown): Promise<RespostaDoConsentimento> {
  try {
    const p = await pedidoDaSessao()
    if (!p) return { ok: false, erro: SEM_LOGIN }
    return await recusarConsentimento(await dependencias(), p, authorizationId)
  } catch (e) {
    console.error('Falha ao recusar a conexão:', e instanceof Error ? e.message : 'erro desconhecido')
    return { ok: false, erro: ERRO_CONEXAO_FALHA }
  }
}
