'use server'

import { revalidatePath } from 'next/cache'
import { obterUsuarioAtual } from '@/lib/auth/sessao'
import { criarClienteAdmin } from '@/lib/supabase/admin'
import { criarClienteServidor } from '@/lib/supabase/server'
import type { RespostaAcao } from '@/services/personalizacao'
import * as a from '@/services/quadro-agenda'
import * as c from '@/services/quadro-compras'
import { criarAgendaRepo, criarComprasRepo } from '@/services/quadro-repo'

// Ações da lista de compras do Quadro. Cada uma confere o login; a família, o papel e o segundo fator
// são conferidos de novo dentro do serviço (contexto). O Quadro não depende do seletor Tudo/Meu/Família.

const NEGADO: RespostaAcao = { ok: false, erro: 'Sua sessão expirou. Entre de novo.' }

async function executar(f: (r: c.ComprasRepo, usuarioId: string) => Promise<RespostaAcao>): Promise<RespostaAcao> {
  const usuario = await obterUsuarioAtual()
  if (!usuario) return NEGADO
  const resposta = await f(criarComprasRepo(await criarClienteServidor(), criarClienteAdmin()), usuario.id)
  if (resposta.ok) revalidatePath('/quadro', 'layout')
  return resposta
}

export async function adicionarCompraAcao(e: { nome: unknown; loja?: unknown; quantidade?: unknown }) {
  return executar((r, u) => c.adicionarCompra(r, u, e))
}

export async function marcarCompraAcao(e: { id: unknown; comprado: unknown }) {
  return executar((r, u) => c.marcarCompra(r, u, e))
}

export async function apagarCompraAcao(id: unknown) {
  return executar((r) => c.apagarCompra(r, id))
}

export async function limparCompradosAcao() {
  return executar((r) => c.limparCompras(r))
}

// ---- agenda ----

async function executarAgenda(f: (r: a.AgendaRepo, usuarioId: string) => Promise<RespostaAcao>): Promise<RespostaAcao> {
  const usuario = await obterUsuarioAtual()
  if (!usuario) return NEGADO
  const resposta = await f(criarAgendaRepo(await criarClienteServidor(), criarClienteAdmin()), usuario.id)
  if (resposta.ok) revalidatePath('/quadro', 'layout')
  return resposta
}

export async function criarCompromissoAcao(e: Parameters<typeof a.criarCompromisso>[2]) {
  return executarAgenda((r, u) => a.criarCompromisso(r, u, e))
}

export async function responderConviteAcao(e: { compromissoId: unknown; resposta: unknown; recado?: unknown }) {
  return executarAgenda((r, u) => a.responderConvite(r, u, e))
}

export async function apagarCompromissoAcao(id: unknown) {
  return executarAgenda((r) => a.apagarCompromisso(r, id))
}
