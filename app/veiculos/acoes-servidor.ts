'use server'

import { revalidatePath } from 'next/cache'
import { obterUsuarioAtual } from '@/lib/auth/sessao'
import { criarClienteAdmin } from '@/lib/supabase/admin'
import { criarClienteDoEspaco } from '@/lib/supabase/leitura'
import { lerEspacoDoPedido } from '@/lib/espaco/servidor'
import type { RespostaAcao } from '@/services/personalizacao'
import * as vc from '@/services/veiculos'
import { criarVeiculosRepo } from '@/services/veiculos-repo'

// Ações chamadas pelas telas de Veículos. Cada uma confere o login antes de qualquer coisa; a casa, o segundo fator
// e o papel de adulto são conferidos de novo dentro do serviço (obterCasaId) e no banco (RLS).

const NEGADO = { ok: false as const, erro: 'Sua sessão expirou. Entre de novo.' }

async function repo() {
  return criarVeiculosRepo(await criarClienteDoEspaco(), criarClienteAdmin(), await lerEspacoDoPedido())
}

async function executar(f: (r: vc.VeiculosRepo) => Promise<RespostaAcao>): Promise<RespostaAcao> {
  const usuario = await obterUsuarioAtual()
  if (!usuario) return NEGADO
  const resposta = await f(await repo())
  if (resposta.ok) revalidatePath('/veiculos', 'layout')
  return resposta
}

// Devolve o id do veículo novo para a tela abrir direto nele.
export async function criarVeiculoAcao(e: vc.EntradaVeiculo): Promise<vc.RespostaCriarVeiculo> {
  const usuario = await obterUsuarioAtual()
  if (!usuario) return NEGADO
  const resposta = await vc.criarVeiculo(await repo(), e)
  if (resposta.ok) revalidatePath('/veiculos', 'layout')
  return resposta
}

export async function atualizarVeiculoAcao(e: vc.EntradaVeiculo & { id: unknown }) {
  return executar((r) => vc.atualizarVeiculo(r, e))
}

export async function arquivarVeiculoAcao(e: { id: unknown; arquivado: unknown }) {
  return executar((r) => vc.arquivarVeiculo(r, e))
}

export async function apagarVeiculoAcao(id: string) {
  return executar((r) => vc.apagarVeiculo(r, id))
}
