'use server'

import { revalidatePath } from 'next/cache'
import { obterUsuarioAtual } from '@/lib/auth/sessao'
import { criarClienteAdmin } from '@/lib/supabase/admin'
import { criarClienteServidor } from '@/lib/supabase/server'
import * as cofre from '@/services/cofre'
import { criarCofreRepo } from '@/services/cofre-repo'
import type { RespostaAcao } from '@/services/personalizacao'

// Ações do cofre. Cada uma confere o login; o serviço confere a casa (que só responde com 2º fator).
// O que chega aqui é SEMPRE texto cifrado (blocos em base64) e chaves públicas: senha e chave abertas nunca saem do aparelho.
// Os itens dizem a que casa pertencem (`casaId`): o serviço confere que a casa é da pessoa e, na família, que ela já tem a chave.

const NEGADO: RespostaAcao = { ok: false, erro: 'Sua sessão expirou. Entre de novo.' }

async function repo() {
  const usuario = await obterUsuarioAtual()
  if (!usuario) return null
  return criarCofreRepo(await criarClienteServidor(), criarClienteAdmin(), usuario.id)
}

async function executar(f: (r: NonNullable<Awaited<ReturnType<typeof repo>>>) => Promise<RespostaAcao>): Promise<RespostaAcao> {
  const r = await repo()
  if (!r) return NEGADO
  const resposta = await f(r)
  if (resposta.ok) revalidatePath('/cofre')
  return resposta
}

export async function criarCofreAcao(perfil: unknown) {
  return executar((r) => cofre.criarMeuCofre(r, perfil))
}

export async function trocarEnvelopesAcao(entrada: unknown) {
  return executar((r) => cofre.trocarEnvelopesDoCofre(r, entrada))
}

export async function salvarItemCofreAcao(entrada: cofre.EntradaItemCofre) {
  return executar((r) => cofre.salvarItemCofre(r, entrada))
}

export async function apagarItemCofreAcao(id: string, casaId?: string) {
  return executar((r) => cofre.mandarItemParaLixeira(r, { id, casaId }))
}

export async function restaurarItemCofreAcao(id: string, casaId?: string) {
  return executar((r) => cofre.restaurarItemDaLixeira(r, { id, casaId }))
}

export async function excluirItemCofreAcao(id: string, casaId?: string) {
  return executar((r) => cofre.excluirItemParaSempre(r, { id, casaId }))
}

export async function esvaziarLixeiraCofreAcao(casaId?: string) {
  return executar((r) => cofre.esvaziarMinhaLixeira(r, casaId))
}

export async function ativarFamiliaCofreAcao(entrada: { casaId: string; envelope: string }) {
  return executar((r) => cofre.ativarCofreDaFamilia(r, entrada))
}

export async function liberarMembroCofreAcao(entrada: cofre.EntradaLiberar) {
  return executar((r) => cofre.liberarMembroDoCofre(r, entrada))
}

export async function dispensarAvisoCofreAcao(id: string) {
  return executar((r) => cofre.dispensarAvisoDeSaida(r, id))
}
