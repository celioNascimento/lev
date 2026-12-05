'use server'

import { revalidatePath } from 'next/cache'
import { obterUsuarioAtual } from '@/lib/auth/sessao'
import { ERRO_SOLICITACAO_SESSAO } from '@/lib/privacidade/solicitacoes'
import { criarClienteAdmin } from '@/lib/supabase/admin'
import type { RespostaAcao } from '@/services/personalizacao'
import * as s from '@/services/solicitacoes-titular'
import { criarSolicitacoesRepo } from '@/services/solicitacoes-titular-repo'

// Responder um pedido: só o encarregado (conta indicada em LEV_ENCARREGADO_USER_ID). O serviço confere de novo.

export async function responderSolicitacaoAcao(entrada: { id: unknown; estado: unknown; resposta: unknown }): Promise<RespostaAcao> {
  const usuario = await obterUsuarioAtual()
  if (!usuario) return { ok: false, erro: ERRO_SOLICITACAO_SESSAO }
  const r = await s.responderSolicitacao(criarSolicitacoesRepo(criarClienteAdmin()), usuario.id, entrada, new Date())
  if (r.ok) revalidatePath('/titular', 'layout')
  return r
}
