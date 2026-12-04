'use server'

import { revalidatePath } from 'next/cache'
import { obterUsuarioAtual } from '@/lib/auth/sessao'
import { criarClienteAdmin } from '@/lib/supabase/admin'
import { criarClienteDoEspaco } from '@/lib/supabase/leitura'
import { lerEspacoDoPedido } from '@/lib/espaco/servidor'
import type { RespostaAcao } from '@/services/personalizacao'
import * as pj from '@/services/projetos'
import { criarProjetosRepo } from '@/services/projetos-repo'
import * as mp from '@/services/mover-projeto'
import { criarMoverProjetoRepo } from '@/services/mover-projeto-repo'
import { criarClienteServidor } from '@/lib/supabase/server'
import { desmarcarGastoProjeto, marcarGastoProjeto, type ProjetoGastosRepo } from '@/services/projeto-gastos'
import { ocultasDaPessoaEntre } from '@/services/ocultacoes-repo'
import { recusarSeOculta } from '@/services/ocultas'
import { criarProjetoGastosRepo } from '@/services/projeto-gastos-repo'

// Ações chamadas pelas telas de Projetos. Cada uma confere o login antes de qualquer coisa; a
// casa e o segundo fator são conferidos de novo dentro do serviço (obterCasaId).

const NEGADO = { ok: false as const, erro: 'Sua sessão expirou. Entre de novo.' }

async function executar(f: (r: pj.ProjetosRepo) => Promise<RespostaAcao>): Promise<RespostaAcao> {
  const usuario = await obterUsuarioAtual()
  if (!usuario) return NEGADO
  const resposta = await f(criarProjetosRepo(await criarClienteDoEspaco(), criarClienteAdmin(), await lerEspacoDoPedido()))
  if (resposta.ok) revalidatePath('/projetos', 'layout')
  return resposta
}

// Devolve o id do projeto novo para a tela abrir direto nele.
export async function criarProjetoAcao(e: { nome: unknown; tipo: unknown; observacao?: unknown }): Promise<pj.RespostaCriarProjeto> {
  const usuario = await obterUsuarioAtual()
  if (!usuario) return NEGADO
  const resposta = await pj.criarProjeto(criarProjetosRepo(await criarClienteDoEspaco(), criarClienteAdmin(), await lerEspacoDoPedido()), e)
  if (resposta.ok) revalidatePath('/projetos', 'layout')
  return resposta
}

export async function atualizarProjetoAcao(e: { id: unknown; nome: unknown; status: unknown; observacao?: unknown }) {
  return executar((r) => pj.atualizarProjeto(r, e))
}

export async function apagarProjetoAcao(id: string) {
  return executar((r) => pj.apagarProjeto(r, id))
}

export async function criarItemProjetoAcao(e: { projetoId: unknown; nome: unknown }) {
  return executar((r) => pj.criarItem(r, e))
}

export async function apagarItemProjetoAcao(id: string) {
  return executar((r) => pj.apagarItem(r, id))
}

export async function salvarPrevistoAcao(e: { itemId: unknown; mes: unknown; valor: unknown }) {
  return executar((r) => pj.salvarPrevisto(r, e))
}

export async function removerPrevistoAcao(e: { itemId: unknown; mes: unknown }) {
  return executar((r) => pj.removerPrevisto(r, e))
}

export async function adicionarLinksItemAcao(e: { itemId: unknown; links: unknown }) {
  return executar((r) => pj.adicionarLinks(r, e))
}

export async function escolherLinkItemAcao(e: { id: unknown; escolhido: unknown }) {
  return executar((r) => pj.escolherLink(r, e))
}

export async function apagarLinkItemAcao(id: string) {
  return executar((r) => pj.apagarLink(r, id))
}

export async function salvarNotaMesAcao(e: { projetoId: unknown; mes: unknown; nota: unknown }) {
  return executar((r) => pj.salvarNotaMes(r, e))
}

// Gastos reais: marcar uma compra do banco/cartão como do projeto. Atualiza também as telas de Contas (a compra aparece marcada).
async function executarGasto(f: (r: ProjetoGastosRepo) => Promise<RespostaAcao>): Promise<RespostaAcao> {
  const usuario = await obterUsuarioAtual()
  if (!usuario) return NEGADO
  const resposta = await f(criarProjetoGastosRepo(await criarClienteDoEspaco(), criarClienteAdmin(), await lerEspacoDoPedido()))
  if (resposta.ok) {
    revalidatePath('/projetos', 'layout')
    revalidatePath('/contas', 'layout')
  }
  return resposta
}

export async function marcarGastoProjetoAcao(e: { transacaoId: unknown; projetoId: unknown; itemId?: unknown; todasParcelas?: unknown }) {
  // Compra que a própria pessoa escondeu (presente oculto) não entra em projeto.
  if (!(await obterUsuarioAtual())) return NEGADO
  const db = await criarClienteDoEspaco()
  const recusa = await recusarSeOculta({ ocultasEntre: (l) => ocultasDaPessoaEntre(db, l) }, e.transacaoId)
  if (recusa) return recusa
  return executarGasto((r) => marcarGastoProjeto(r, e))
}

export async function desmarcarGastoProjetoAcao(e: { transacaoId: unknown }) {
  return executarGasto((r) => desmarcarGastoProjeto(r, e))
}

// Mover um projeto entre Meu e Família. Não depende do espaço ativo: olha os espaços da própria pessoa (login com RLS).
const SEM_SESSAO_MOVER: mp.RespostaMoverProjeto = { ok: false, erro: 'Sua sessão expirou. Entre de novo.' }

async function moverProjetoRepo() {
  const usuario = await obterUsuarioAtual()
  if (!usuario) return null
  return criarMoverProjetoRepo(await criarClienteServidor(), criarClienteAdmin())
}

export async function previaMoverProjetoAcao(e: { projetoId: unknown; destino: unknown }): Promise<mp.RespostaMoverProjeto> {
  const r = await moverProjetoRepo()
  return r ? mp.previaMoverProjeto(r, e) : SEM_SESSAO_MOVER
}

export async function moverProjetoAcao(e: { projetoId: unknown; destino: unknown }): Promise<mp.RespostaMoverProjeto> {
  const r = await moverProjetoRepo()
  if (!r) return SEM_SESSAO_MOVER
  const resposta = await mp.moverProjeto(r, e)
  if (resposta.ok) {
    revalidatePath('/projetos', 'layout')
    revalidatePath('/')
  }
  return resposta
}
