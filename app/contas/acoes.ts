'use server'

import { revalidatePath } from 'next/cache'
import { obterUsuarioAtual } from '@/lib/auth/sessao'
import { criarClienteAdmin } from '@/lib/supabase/admin'
import { criarClienteServidor } from '@/lib/supabase/server'
import * as p from '@/services/personalizacao'
import { criarPersonalizacaoRepo } from '@/services/personalizacao-repo'

// Ações chamadas pelas telas de Contas. Cada uma confere o login antes de qualquer coisa; a
// casa e o segundo fator são conferidos de novo dentro do serviço (obterCasaId).

const NEGADO: p.RespostaAcao = { ok: false, erro: 'Sua sessão expirou. Entre de novo.' }

async function repo() {
  const usuario = await obterUsuarioAtual()
  if (!usuario) return null
  return criarPersonalizacaoRepo(await criarClienteServidor(), criarClienteAdmin())
}

async function executar(f: (r: NonNullable<Awaited<ReturnType<typeof repo>>>) => Promise<p.RespostaAcao>): Promise<p.RespostaAcao> {
  const r = await repo()
  if (!r) return NEGADO
  const resposta = await f(r)
  if (resposta.ok) revalidatePath('/contas', 'layout')
  return resposta
}

export async function corrigirCategoriaAcao(e: p.EntradaCorrecao) {
  return executar((r) => p.corrigirCategoria(r, e))
}

export async function contarSemelhantesAcao(trecho: string): Promise<number> {
  const r = await repo()
  return r ? p.contarSemelhantes(r, trecho) : 0
}

export async function salvarRendaAcao(e: { valor: unknown; desdeMes: unknown }) {
  return executar((r) => p.salvarRenda(r, e))
}

export async function salvarOrcamentoAcao(e: { grupo: unknown; teto: unknown }) {
  return executar((r) => p.salvarOrcamento(r, e))
}

export async function removerOrcamentoAcao(grupo: string) {
  return executar((r) => p.removerOrcamento(r, grupo))
}

export async function salvarConfigCartaoAcao(e: { fechamento: unknown; vencimento: unknown; contar?: unknown }) {
  return executar((r) => p.salvarConfigCartao(r, e))
}

export async function criarCategoriaAcao(e: { nome: unknown }) {
  return executar((r) => p.criarCategoria(r, e))
}

export async function renomearCategoriaAcao(e: { de: unknown; para: unknown }) {
  return executar((r) => p.renomearCategoria(r, e))
}

export async function apagarCategoriaAcao(e: { nome: unknown }) {
  return executar((r) => p.apagarCategoria(r, e))
}

export async function salvarApelidoBancoAcao(e: { original: unknown; apelido: unknown }) {
  return executar((r) => p.salvarApelidoBanco(r, e))
}

export async function salvarNotaAcao(e: { transacaoId: unknown; nota: unknown }) {
  return executar((r) => p.salvarNota(r, e))
}
