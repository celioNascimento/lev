'use server'

import { revalidatePath } from 'next/cache'
import { obterUsuarioAtual } from '@/lib/auth/sessao'
import { criarClienteAdmin } from '@/lib/supabase/admin'
import { criarClienteDoEspaco } from '@/lib/supabase/leitura'
import { lerEspacoDoPedido } from '@/lib/espaco/servidor'
import * as imp from '@/services/importacao'
import { criarImportacaoRepo } from '@/services/importacao-repo'
import { avisarOrcamentoDepois } from '../avisar-orcamento'

// Ações da tela de importar extratos. Cada uma confere o login antes de qualquer coisa; a casa e o segundo
// fator são conferidos de novo dentro do serviço (obterCasaId).

const NEGADO = { ok: false, erro: 'Sua sessão expirou. Entre de novo.' } as const

async function repo() {
  const usuario = await obterUsuarioAtual()
  if (!usuario) return null
  return criarImportacaoRepo(await criarClienteDoEspaco(), criarClienteAdmin(), await lerEspacoDoPedido())
}

export async function previaImportacaoAcao(e: { contaId: unknown; arquivos: unknown }) {
  const r = await repo()
  return r ? imp.previaImportacao(r, e) : NEGADO
}

export async function confirmarImportacaoAcao(e: { contaId: unknown; arquivos: unknown; mesesFatura?: unknown }) {
  const r = await repo()
  if (!r) return NEGADO
  const resposta = await imp.confirmarImportacao(r, e)
  if (resposta.ok) {
    revalidatePath('/contas', 'layout')
    // Uma importação em lote gera, no máximo, um aviso com tudo o que estourou.
    await avisarOrcamentoDepois()
  }
  return resposta
}

export async function desfazerImportacaoAcao(loteId: unknown) {
  const r = await repo()
  if (!r) return NEGADO
  const resposta = await imp.desfazerImportacao(r, loteId)
  if (resposta.ok) revalidatePath('/contas', 'layout')
  return resposta
}
