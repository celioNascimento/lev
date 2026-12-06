// O pedido do widget do Android, de ponta a ponta: confere o login do aparelho, lê a atenção do dia e monta o JSON.
// O widget tem a SUA sessão (feita no pareamento, com senha e código), separada da do app: por isso não há cookies aqui,
// e o banco (RLS) continua exigindo senha + código (aal2) em toda leitura.

import { createClient, type SupabaseClient, type User } from '@supabase/supabase-js'
import { decidirRota, type EstadoDeAcesso } from '@/lib/auth/rotas'
import { lerConfigSupabase } from '@/lib/env'
import { casaIdsDoEspaco } from '@/lib/espaco/espaco'
import { precisaTrocarSenha } from '@/lib/familia/filho'
import { ehContaDeTablet } from '@/lib/familia/tablet'
import { diaDeHoje } from '@/lib/financas/periodo'
import { precisaAceitar } from '@/lib/legal/aceite'
import { exclusaoAgendada } from '@/lib/privacidade/exclusao'
import { comFiltroDeEspaco } from '@/lib/supabase/filtro-espaco'
import { montarPayloadDoWidget, type PayloadDoWidget } from '@/lib/widget/payload'
import { nivelDoToken, type OpcoesDoWidget } from '@/lib/widget/requisicao'
import { fichasDoWidget, ordemDasFichas } from '@/lib/widget/fichas'
import { listarCasas } from '@/services/casas-repo'
import { lerItensDaHome, type ClientesDaHome } from '@/services/home-itens'
import { lerDadosDasFichas } from '@/services/home-resumo'

export type ResultadoDoWidget =
  | { ok: true; payload: PayloadDoWidget }
  // sem-login: token ausente, vencido ou inválido (o widget deve renovar a sessão ou pedir o pareamento).
  // acesso-bloqueado: a conta existe, mas o app também não abriria a tela inicial (falta o código, aceitar os termos, exclusão pedida, tablet...).
  | { ok: false; erro: 'sem-login' | 'acesso-bloqueado' }

export type DependenciasDoWidget = {
  // Cliente com o token da pessoa (RLS) e a chave de serviço. Trocáveis nos testes.
  criarClienteDoToken: (token: string) => SupabaseClient
  criarAdmin: () => SupabaseClient
  agora: () => Date
}

export function criarClienteDoToken(token: string): SupabaseClient {
  const { url, chavePublica } = lerConfigSupabase()
  return createClient(url, chavePublica, {
    global: { headers: { Authorization: `Bearer ${token}` } },
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  })
}

// A mesma pergunta que a barreira do app faz (lib/auth/rotas.ts): "essa conta abriria a tela inicial?". Uma regra só, nos dois lugares.
export function estadoDoUsuario(usuario: User, nivel: 'aal1' | 'aal2' | null): EstadoDeAcesso {
  const tablet = ehContaDeTablet(usuario.app_metadata)
  return {
    logado: true,
    nivel: nivel === 'aal2' ? 'aal2' : 'aal1',
    temAparelho: Boolean(usuario.factors?.some((f) => f.factor_type === 'totp' && f.status === 'verified')),
    precisaTrocarSenha: precisaTrocarSenha(usuario.app_metadata),
    tablet,
    precisaAceitar: precisaAceitar(usuario.app_metadata, tablet),
    exclusaoAgendada: exclusaoAgendada(usuario.app_metadata),
  }
}

export async function lerPayloadDoWidget(token: string, opcoes: OpcoesDoWidget, dep: DependenciasDoWidget): Promise<ResultadoDoWidget> {
  const cliente = dep.criarClienteDoToken(token)
  // getUser confere o token com o servidor do Supabase (não confia só na assinatura).
  const { data, error } = await cliente.auth.getUser(token)
  if (error || !data.user) return { ok: false, erro: 'sem-login' }

  const estado = estadoDoUsuario(data.user, nivelDoToken(token))
  if (decidirRota('/', estado).tipo !== 'seguir') return { ok: false, erro: 'acesso-bloqueado' }

  const casas = await listarCasas(cliente)
  const clientes: ClientesDaHome = { db: comFiltroDeEspaco(cliente, casaIdsDoEspaco(casas, opcoes.espaco)), dbSemFiltro: cliente, admin: dep.criarAdmin() }
  const agora = dep.agora()
  const lido = await lerItensDaHome({ clientes, usuarioId: data.user.id, espaco: opcoes.espaco, hoje: diaDeHoje() })
  // As fichas só existem para quem pode ver finanças (o catálogo diz por papel); as leituras já vêm protegidas contra falha.
  const ordem = ordemDasFichas(opcoes.blocos, lido.papel)
  const fichas = ordem.length > 0 ? fichasDoWidget(ordem, await lerDadosDasFichas(clientes.db, ordem), opcoes.esconderValores) : []

  return {
    ok: true,
    payload: montarPayloadDoWidget({ itens: lido.itens, hoje: lido.hoje, fora: lido.fora, espaco: opcoes.espaco, esconderValores: opcoes.esconderValores, geradoEm: agora.toISOString(), fichas }),
  }
}
