'use server'

import { revalidatePath } from 'next/cache'
import { obterUsuarioAtual } from '@/lib/auth/sessao'
import { ERRO_SOLICITACAO_SESSAO } from '@/lib/privacidade/solicitacoes'
import { criarClienteAdmin } from '@/lib/supabase/admin'
import type { RespostaAcao } from '@/services/personalizacao'
import * as s from '@/services/solicitacoes-titular'
import { criarSolicitacoesRepo } from '@/services/solicitacoes-titular-repo'

// Abrir um pedido do titular. O id vem da sessão; o serviço confere papel, texto, limite de pedidos e o filho (se houver).

export async function abrirSolicitacaoAcao(entrada: { tipo: unknown; descricao: unknown; emNomeDe?: unknown }): Promise<RespostaAcao> {
  const usuario = await obterUsuarioAtual()
  if (!usuario) return { ok: false, erro: ERRO_SOLICITACAO_SESSAO }
  const r = await s.abrirSolicitacao(criarSolicitacoesRepo(criarClienteAdmin()), usuario.id, entrada, new Date())
  if (r.ok) revalidatePath('/titular')
  return r
}
