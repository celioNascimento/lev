'use server'

import { revalidatePath } from 'next/cache'
import { obterUsuarioAtual } from '@/lib/auth/sessao'
import { ERRO_EXCLUSAO_SESSAO } from '@/lib/privacidade/exclusao'
import { criarClienteAdmin } from '@/lib/supabase/admin'
import * as e from '@/services/exclusao-conta'
import { criarExclusaoRepo } from '@/services/exclusao-conta-repo'
import type { RespostaAcao } from '@/services/personalizacao'

// Pedir e cancelar a exclusão da própria conta. O id vem da sessão; o serviço confere papel, confirmação e pedido anterior.

const NEGADO: RespostaAcao = { ok: false, erro: ERRO_EXCLUSAO_SESSAO }

export async function pedirExclusaoAcao(entrada: { confirmacao: unknown; entendi: unknown; desconectarBancos: unknown }): Promise<RespostaAcao> {
  const usuario = await obterUsuarioAtual()
  if (!usuario) return NEGADO
  const r = await e.agendarExclusao(criarExclusaoRepo(criarClienteAdmin()), usuario.id, entrada, new Date())
  if (r.ok) revalidatePath('/', 'layout')
  return r
}

export async function cancelarExclusaoAcao(): Promise<RespostaAcao> {
  const usuario = await obterUsuarioAtual()
  if (!usuario) return NEGADO
  const r = await e.cancelarExclusao(criarExclusaoRepo(criarClienteAdmin()), usuario.id)
  if (r.ok) revalidatePath('/', 'layout')
  return r
}
