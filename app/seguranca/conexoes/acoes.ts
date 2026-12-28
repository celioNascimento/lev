'use server'

import { revalidatePath } from 'next/cache'
import { ROTA_APLICATIVOS_CONECTADOS } from '@/lib/mcp/consentimento'
import { pedidoDaSessao } from '@/lib/mcp/sessao-do-pedido'
import { criarClienteAdmin } from '@/lib/supabase/admin'
import { criarClienteServidor } from '@/lib/supabase/server'
import { ERRO_CONEXAO_FALHA, desligarConexao } from '@/services/conexoes-mcp'
import { criarConexoesRepo, criarOAuthDoUsuario } from '@/services/conexoes-mcp-repo'

export type RespostaDeDesligar = { ok: true } | { ok: false; erro: string }

// Desligar uma conexão. O id de quem pede vem da sessão; o serviço só desliga as conexões da própria pessoa.
export async function desligarConexaoAcao(id: unknown): Promise<RespostaDeDesligar> {
  try {
    const p = await pedidoDaSessao()
    if (!p) return { ok: false, erro: 'Entre no Levia de novo para continuar.' }
    const r = await desligarConexao({ repo: criarConexoesRepo(criarClienteAdmin()), oauth: criarOAuthDoUsuario(await criarClienteServidor()) }, p, id)
    if (r.ok) revalidatePath(ROTA_APLICATIVOS_CONECTADOS)
    return r
  } catch (e) {
    console.error('Falha ao desligar a conexão:', e instanceof Error ? e.message : 'erro desconhecido')
    return { ok: false, erro: ERRO_CONEXAO_FALHA }
  }
}
