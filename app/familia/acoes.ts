'use server'

import { revalidatePath } from 'next/cache'
import { obterUsuarioAtual } from '@/lib/auth/sessao'
import { criarClienteAdmin } from '@/lib/supabase/admin'
import { criarClienteServidor } from '@/lib/supabase/server'
import * as g from '@/services/familia-gestao'
import { criarGestaoRepo } from '@/services/familia-gestao-repo'
import type { RespostaAcao } from '@/services/personalizacao'

// Ações da gestão da família. Cada uma confere o login; a chave de abertura, a família e a permissão de gerir
// são conferidas de novo dentro do serviço.

const NEGADO: RespostaAcao = { ok: false, erro: 'Sua sessão expirou. Entre de novo.' }

async function executar(f: (r: g.GestaoRepo, usuarioId: string) => Promise<RespostaAcao>): Promise<RespostaAcao> {
  const usuario = await obterUsuarioAtual()
  if (!usuario) return NEGADO
  const resposta = await f(criarGestaoRepo(await criarClienteServidor(), criarClienteAdmin(), usuario.id), usuario.id)
  if (resposta.ok) revalidatePath('/familia')
  return resposta
}

export async function removerPessoaAcao(alvoId: unknown) {
  return executar((r, u) => g.removerPessoa(r, u, alvoId))
}

export async function passarParaAdultoAcao(alvoId: unknown) {
  return executar((r, u) => g.passarParaAdulto(r, u, alvoId))
}

export async function definirPermissaoAcao(e: { alvoId: unknown; valor: unknown }) {
  return executar((r, u) => g.definirPermissao(r, u, e.alvoId, e.valor))
}
