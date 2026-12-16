'use server'

import { revalidatePath } from 'next/cache'
import { after } from 'next/server'
import { obterUsuarioAtual } from '@/lib/auth/sessao'
import { diaDeHoje } from '@/lib/financas/periodo'
import { criarClienteAdmin } from '@/lib/supabase/admin'
import { criarClienteServidor } from '@/lib/supabase/server'
import type { RespostaAcao } from '@/services/personalizacao'
import * as a from '@/services/quadro-agenda'
import * as c from '@/services/quadro-compras'
import * as custos from '@/services/quadro-custos'
import { criarCustosRepo } from '@/services/quadro-custos-repo'
import * as p from '@/services/quadro-pedidos'
import * as l from '@/services/quadro-lembretes'
import * as t from '@/services/quadro-tarefas'
import type { Avisar } from '@/services/quadro-avisos'
import { criarAvisadorDoServidor } from '@/services/quadro-avisos-repo'
import { criarAvisosDoQuadro, type AvisosDoQuadro } from '@/services/muse-avisos'
import { criarAvisosRepo } from '@/services/muse-avisos-repo'
import { criarAgendaRepo, criarComprasRepo, criarLembretesRepo, criarPedidosRepo, criarTarefasRepo } from '@/services/quadro-repo'

// Ações da lista de compras do Quadro. Cada uma confere o login; a família, o papel e o segundo fator
// são conferidos de novo dentro do serviço (contexto). O Quadro não depende do seletor Tudo/Meu/Família.

const NEGADO: RespostaAcao = { ok: false, erro: 'Sua sessão expirou. Entre de novo.' }

// O aviso no celular roda depois da resposta (after) e nunca atrapalha: sem as chaves VAPID, simplesmente não chega.
// Respeita a chave "Casa e família" de quem recebe.
function avisarDepois(admin: ReturnType<typeof criarClienteAdmin>): Avisar {
  const avisador = criarAvisadorDoServidor(admin)
  return async (ids, aviso) => { after(() => avisador(ids, aviso)) }
}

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

async function executarAgenda(f: (r: a.AgendaRepo, usuarioId: string, avisar: Avisar, avisos: AvisosDoQuadro) => Promise<RespostaAcao>): Promise<RespostaAcao> {
  const usuario = await obterUsuarioAtual()
  if (!usuario) return NEGADO
  const admin = criarClienteAdmin()
  const resposta = await f(criarAgendaRepo(await criarClienteServidor(), admin), usuario.id, avisarDepois(admin), criarAvisosDoQuadro(criarAvisosRepo(admin)))
  if (resposta.ok) revalidatePath('/quadro', 'layout')
  return resposta
}

export async function criarCompromissoAcao(e: Parameters<typeof a.criarCompromisso>[2]) {
  return executarAgenda((r, u, av, avisos) => a.criarCompromisso(r, u, e, undefined, av, avisos, diaDeHoje()))
}

export async function editarCompromissoAcao(e: Parameters<typeof a.editarCompromisso>[1]) {
  return executarAgenda((r, u, av, avisos) => a.editarCompromisso(r, e, av, u, avisos, diaDeHoje()))
}

export async function responderConviteAcao(e: { compromissoId: unknown; resposta: unknown; recado?: unknown }) {
  return executarAgenda((r, u) => a.responderConvite(r, u, e))
}

export async function apagarCompromissoAcao(id: unknown) {
  return executarAgenda((r, _u, _av, avisos) => a.apagarCompromisso(r, id, avisos))
}

// Custo previsto do compromisso (só adulto; o serviço confere o papel). Os dois campos vazios tiram o custo.
export async function salvarCustoAcao(e: { compromissoId: unknown; valor?: unknown; categoria?: unknown }): Promise<RespostaAcao> {
  const usuario = await obterUsuarioAtual()
  if (!usuario) return NEGADO
  const resposta = await custos.salvarCusto(criarCustosRepo(await criarClienteServidor(), criarClienteAdmin()), e)
  if (resposta.ok) revalidatePath('/quadro', 'layout')
  return resposta
}

// ---- pedidos de permissão ----

async function executarPedido(f: (r: p.PedidosRepo, usuarioId: string, avisar: Avisar) => Promise<RespostaAcao>): Promise<RespostaAcao> {
  const usuario = await obterUsuarioAtual()
  if (!usuario) return NEGADO
  const admin = criarClienteAdmin()
  const resposta = await f(criarPedidosRepo(await criarClienteServidor(), admin), usuario.id, avisarDepois(admin))
  if (resposta.ok) revalidatePath('/quadro', 'layout')
  return resposta
}

export async function criarPedidoAcao(e: { titulo: unknown; dia: unknown; horaInicio?: unknown; local?: unknown; recado?: unknown }) {
  return executarPedido((r, u, av) => p.criarPedido(r, u, e, diaDeHoje(), av))
}

export async function pedirAlteracaoAcao(e: { tipo: unknown; compromissoId: unknown; dia?: unknown; horaInicio?: unknown; local?: unknown; recado?: unknown }) {
  return executarPedido((r, u, av) => p.pedirAlteracao(r, u, e, diaDeHoje(), av))
}

export async function verPedidoAcao(id: unknown) {
  return executarPedido((r, u, av) => p.verPedido(r, u, id, av))
}

export async function responderPedidoAcao(e: { pedidoId: unknown; decisao: unknown; recado?: unknown }) {
  return executarPedido((r, u, av) => p.responderPedido(r, u, e, av))
}

// ---- tarefas ----

async function executarTarefa(f: (r: t.TarefasRepo, usuarioId: string, avisar: Avisar) => Promise<RespostaAcao>): Promise<RespostaAcao> {
  const usuario = await obterUsuarioAtual()
  if (!usuario) return NEGADO
  const admin = criarClienteAdmin()
  const resposta = await f(criarTarefasRepo(await criarClienteServidor(), admin), usuario.id, avisarDepois(admin))
  if (resposta.ok) revalidatePath('/quadro', 'layout')
  return resposta
}

export async function criarTarefaAcao(e: { titulo: unknown; materia?: unknown; prazo: unknown; repeteSemanal?: unknown; privada?: unknown; responsavelId: unknown }) {
  return executarTarefa((r, u, av) => t.criarTarefa(r, u, e, diaDeHoje(), av))
}

export async function marcarTarefaAcao(e: { id: unknown; feita: unknown }) {
  return executarTarefa((r, u) => t.marcarTarefa(r, u, e, diaDeHoje()))
}

export async function conferirTarefaAcao(id: unknown) {
  return executarTarefa((r, u) => t.conferirTarefa(r, u, id, diaDeHoje()))
}

export async function apagarTarefaAcao(id: unknown) {
  return executarTarefa((r, u) => t.apagarTarefa(r, u, id))
}

export async function editarTarefaAcao(e: { id: unknown; titulo: unknown; materia?: unknown; prazo: unknown; repeteSemanal?: unknown; privada?: unknown; responsavelId: unknown }) {
  return executarTarefa((r, u, av) => t.editarTarefa(r, u, e, diaDeHoje(), av))
}

export async function privacidadeTarefaAcao(e: { id: unknown; privada: unknown }) {
  return executarTarefa((r, u) => t.mudarPrivacidade(r, u, e))
}

// ---- lembretes ----

async function executarLembrete(f: (r: l.LembretesRepo, usuarioId: string, avisar: Avisar) => Promise<RespostaAcao>): Promise<RespostaAcao> {
  const usuario = await obterUsuarioAtual()
  if (!usuario) return NEGADO
  const admin = criarClienteAdmin()
  const resposta = await f(criarLembretesRepo(await criarClienteServidor(), admin), usuario.id, avisarDepois(admin))
  if (resposta.ok) revalidatePath('/quadro', 'layout')
  return resposta
}

type DadosLembrete = { titulo: unknown; dia: unknown; hora?: unknown; repete?: unknown; daFamilia?: unknown; responsavelId: unknown }

export async function criarLembreteAcao(e: DadosLembrete) {
  return executarLembrete((r, u, av) => l.criarLembrete(r, u, e, diaDeHoje(), av))
}

export async function editarLembreteAcao(e: DadosLembrete & { id: unknown }) {
  return executarLembrete((r, u, av) => l.editarLembrete(r, u, e, diaDeHoje(), av))
}

export async function marcarLembreteAcao(id: unknown) {
  return executarLembrete((r, u) => l.marcarLembrete(r, u, id, diaDeHoje()))
}

export async function desfazerLembreteAcao(id: unknown) {
  return executarLembrete((r, u) => l.desfazerLembrete(r, u, id))
}

export async function apagarLembreteAcao(id: unknown) {
  return executarLembrete((r, u) => l.apagarLembrete(r, u, id))
}
