'use server'

import { obterUsuarioAtual } from '@/lib/auth/sessao'
import { criarClienteAdmin } from '@/lib/supabase/admin'
import * as push from '@/services/push'
import { criarAssinaturasRepo } from '@/services/push-repo'

// Ligar e desligar o aviso das contas no celular. Cada ação confere o login antes de qualquer coisa
// e só mexe nas assinaturas da própria pessoa.

const NEGADO: push.RespostaPush = { ok: false, erro: 'Sua sessão expirou. Entre de novo.' }

export async function ligarAvisoAcao(assinatura: { endpoint: string; p256dh: string; auth: string }): Promise<push.RespostaPush> {
  const usuario = await obterUsuarioAtual()
  if (!usuario) return NEGADO
  return push.ligarAviso(criarAssinaturasRepo(criarClienteAdmin()), usuario.id, assinatura)
}

export async function desligarAvisoAcao(endpoint: string): Promise<push.RespostaPush> {
  const usuario = await obterUsuarioAtual()
  if (!usuario) return NEGADO
  return push.desligarAviso(criarAssinaturasRepo(criarClienteAdmin()), usuario.id, endpoint)
}
