'use server'

import { revalidatePath } from 'next/cache'
import { obterUsuarioAtual } from '@/lib/auth/sessao'
import { cadastroAberto } from '@/lib/familia/chave'
import { podeGerirAFamilia } from '@/lib/familia/pode-gerir'
import { diaDeHoje } from '@/lib/financas/periodo'
import { criarClienteAdmin } from '@/lib/supabase/admin'
import { criarClienteServidor } from '@/lib/supabase/server'
import * as d from '@/services/datas-familia'
import { criarDatasGestaoRepo } from '@/services/datas-familia-repo'
import * as c from '@/services/familia-convite'
import { criarConviteRepo } from '@/services/familia-convite-repo'
import * as f from '@/services/familia-filho'
import { criarFilhoRepo } from '@/services/familia-filho-repo'
import * as fi from '@/services/familia-ficha'
import { criarFichaRepo } from '@/services/familia-ficha-repo'
import { lerChavesDaFicha } from '@/lib/familia/ficha-cripto'
import { aniversarioDoNascimento } from '@/lib/familia/ficha-filho'
import * as g from '@/services/familia-gestao'
import { contextoGestaoDaPessoa, criarGestaoRepo } from '@/services/familia-gestao-repo'
import * as t from '@/services/familia-tablet'
import { criarTabletRepo } from '@/services/familia-tablet-repo'
import type { RespostaAcao } from '@/services/personalizacao'

// Ações da gestão da família. Cada uma confere o login; a chave de abertura, a família e a permissão de gerir
// são conferidas de novo dentro do serviço.

const NEGADO: RespostaAcao = { ok: false, erro: 'Sua sessão expirou. Entre de novo.' }

// Para o atalho do ☰: a pessoa pode gerir a família (com a chave ligada)? Nulo = não deu para saber (o menu não mostra a linha).
export async function podeGerirFamiliaAcao(): Promise<boolean | null> {
  try {
    if (!cadastroAberto()) return false
    const usuario = await obterUsuarioAtual()
    if (!usuario) return null
    return podeGerirAFamilia(await contextoGestaoDaPessoa(await criarClienteServidor(), usuario.id))
  } catch {
    return null
  }
}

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

// ---- convites de adulto ----

export async function criarConviteAcao(e: { nome: unknown }): Promise<c.RespostaCriarConvite> {
  const usuario = await obterUsuarioAtual()
  if (!usuario) return { ok: false, erro: 'Sua sessão expirou. Entre de novo.' }
  const r = await c.criarConvite(criarConviteRepo(await criarClienteServidor(), criarClienteAdmin(), usuario.id), usuario.id, e, new Date())
  if (r.ok) revalidatePath('/familia')
  return r
}

export async function cancelarConviteAcao(id: unknown): Promise<RespostaAcao> {
  const usuario = await obterUsuarioAtual()
  if (!usuario) return NEGADO
  const r = await c.cancelarConvite(criarConviteRepo(await criarClienteServidor(), criarClienteAdmin(), usuario.id), usuario.id, id)
  if (r.ok) revalidatePath('/familia')
  return r
}

// ---- filhos ----

export async function cadastrarFilhoAcao(e: { nome: unknown; aceiteResponsavel: unknown }): Promise<f.AcessoDoFilho> {
  const usuario = await obterUsuarioAtual()
  if (!usuario) return { ok: false, erro: 'Sua sessão expirou. Entre de novo.' }
  const r = await f.cadastrarFilho(criarFilhoRepo(await criarClienteServidor(), criarClienteAdmin(), usuario.id), usuario.id, e)
  if (r.ok) revalidatePath('/familia')
  return r
}

export async function redefinirAcessoAcao(alvoId: unknown): Promise<f.AcessoDoFilho> {
  const usuario = await obterUsuarioAtual()
  if (!usuario) return { ok: false, erro: 'Sua sessão expirou. Entre de novo.' }
  const r = await f.redefinirAcessoDoFilho(criarFilhoRepo(await criarClienteServidor(), criarClienteAdmin(), usuario.id), usuario.id, alvoId)
  if (r.ok) revalidatePath('/familia')
  return r
}

// ---- filho dormente (sem acesso ainda) e ficha da criança ----

export async function cadastrarFilhoDormenteAcao(e: { nome: unknown; aceiteResponsavel: unknown }): Promise<f.CadastroDormente> {
  const usuario = await obterUsuarioAtual()
  if (!usuario) return { ok: false, erro: 'Sua sessão expirou. Entre de novo.' }
  const r = await f.cadastrarFilhoDormente(criarFilhoRepo(await criarClienteServidor(), criarClienteAdmin(), usuario.id), usuario.id, e)
  if (r.ok) revalidatePath('/familia')
  return r
}

export async function darAcessoAoFilhoAcao(alvoId: unknown): Promise<f.AcessoDoFilho> {
  const usuario = await obterUsuarioAtual()
  if (!usuario) return { ok: false, erro: 'Sua sessão expirou. Entre de novo.' }
  const r = await f.darAcessoAoFilho(criarFilhoRepo(await criarClienteServidor(), criarClienteAdmin(), usuario.id), usuario.id, alvoId)
  if (r.ok) revalidatePath('/familia')
  return r
}

export async function lerFichaAcao(filhoId: unknown): Promise<fi.RespostaFicha> {
  const usuario = await obterUsuarioAtual()
  if (!usuario) return { ok: false, erro: 'Sua sessão expirou. Entre de novo.' }
  return fi.lerFicha(criarFichaRepo(await criarClienteServidor(), criarClienteAdmin(), usuario.id), () => lerChavesDaFicha(), usuario.id, filhoId)
}

export async function salvarFichaAcao(e: { filhoId: unknown; ficha: unknown }): Promise<fi.RespostaSalvar> {
  const usuario = await obterUsuarioAtual()
  if (!usuario) return { ok: false, erro: 'Sua sessão expirou. Entre de novo.' }
  const r = await fi.salvarFicha(criarFichaRepo(await criarClienteServidor(), criarClienteAdmin(), usuario.id), () => lerChavesDaFicha(), usuario.id, e.filhoId, e.ficha)
  if (!r.ok) return r
  // O nascimento da ficha é o único lugar onde se informa a data: aqui ele também vira o aniversário (avisos e Quadro).
  const aberta = typeof e.ficha === 'object' && e.ficha !== null ? (e.ficha as { aberta?: { nascimento?: unknown } }).aberta : undefined
  const sync = await d.salvarDataDoFilho(criarDatasGestaoRepo(await criarClienteServidor(), criarClienteAdmin(), usuario.id), { filhoId: e.filhoId, data: aniversarioDoNascimento(aberta?.nascimento) }, diaDeHoje())
  revalidatePath('/familia')
  return sync.ok ? r : { ok: false, erro: 'A ficha foi salva, mas não deu para atualizar o aniversário. Tente salvar de novo.' }
}

// ---- tablets ----

export async function criarCodigoDoTabletAcao(e: { nome: unknown }): Promise<t.RespostaCriarCodigo> {
  const usuario = await obterUsuarioAtual()
  if (!usuario) return { ok: false, erro: 'Sua sessão expirou. Entre de novo.' }
  const r = await t.criarCodigoDoTablet(criarTabletRepo(await criarClienteServidor(), criarClienteAdmin(), usuario.id), usuario.id, e, new Date())
  if (r.ok) revalidatePath('/familia')
  return r
}

export async function desligarTabletAcao(alvoId: unknown): Promise<RespostaAcao> {
  const usuario = await obterUsuarioAtual()
  if (!usuario) return NEGADO
  const r = await t.desligarTablet(criarTabletRepo(await criarClienteServidor(), criarClienteAdmin(), usuario.id), usuario.id, alvoId)
  if (r.ok) revalidatePath('/familia')
  return r
}

// ---- datas da família ----

export async function salvarDataDoFilhoAcao(e: { filhoId: unknown; data: unknown }): Promise<RespostaAcao> {
  const usuario = await obterUsuarioAtual()
  if (!usuario) return NEGADO
  const r = await d.salvarDataDoFilho(criarDatasGestaoRepo(await criarClienteServidor(), criarClienteAdmin(), usuario.id), e, diaDeHoje())
  if (r.ok) revalidatePath('/familia')
  return r
}

export async function salvarCasamentoAcao(e: { data: unknown }): Promise<RespostaAcao> {
  const usuario = await obterUsuarioAtual()
  if (!usuario) return NEGADO
  const r = await d.salvarCasamento(criarDatasGestaoRepo(await criarClienteServidor(), criarClienteAdmin(), usuario.id), usuario.id, e.data, diaDeHoje())
  if (r.ok) revalidatePath('/familia')
  return r
}
