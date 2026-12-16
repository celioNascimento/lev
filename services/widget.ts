// O pedido do widget do Android, de ponta a ponta: confere o login do aparelho, lê a atenção do dia e monta o JSON.
// O widget tem a SUA sessão (feita no pareamento, com senha e código), separada da do app: por isso não há cookies aqui,
// e o banco (RLS) continua exigindo senha + código (aal2) em toda leitura.

import { createClient, type SupabaseClient, type User } from '@supabase/supabase-js'
import { decidirRota, type EstadoDeAcesso } from '@/lib/auth/rotas'
import { lerConfigSupabase } from '@/lib/env'
import { casaIdsDoEspaco } from '@/lib/espaco/espaco'
import { precisaTrocarSenha } from '@/lib/familia/filho'
import { ehContaDeTablet } from '@/lib/familia/tablet'
import { diaDeHoje, mesDeHoje } from '@/lib/financas/periodo'
import { horaDeAgora } from '@/lib/home/modulos'
import { precisaAceitar } from '@/lib/legal/aceite'
import { exclusaoAgendada } from '@/lib/privacidade/exclusao'
import { comFiltroDeEspaco } from '@/lib/supabase/filtro-espaco'
import { montarPayloadDoWidget, type PayloadDoWidget } from '@/lib/widget/payload'
import { sessaoIdDoToken } from '@/lib/widget/aparelhos'
import { nivelDoToken, type OpcoesDoWidget } from '@/lib/widget/requisicao'
import { cartaoDeProjetos, cartaoDeSecoes, type CartaoDoWidget } from '@/lib/widget/cartoes'
import { cartaoDoMes } from '@/lib/widget/mes'
import { blocosDisponiveis, escolherBlocos, type CartaoId } from '@/lib/widget/escolha'
import { fichasDoWidget } from '@/lib/widget/fichas'
import { listarCasas } from '@/services/casas-repo'
import { lerItensDaHome, type ClientesDaHome } from '@/services/home-itens'
import { secoesDaListaDeCompras, secoesDoCofreDaHome, secoesDoProximoCompromissoDaHome, secoesDosVeiculosDaHome } from '@/services/home-modulos'
import { lerCaixaDoMes } from '@/services/home-mes'
import { lerDadosDasFichas, lerResumoDosProjetos } from '@/services/home-resumo'

export type ResultadoDoWidget =
  | { ok: true; payload: PayloadDoWidget }
  // sem-login: token ausente, vencido ou inválido (o widget deve renovar a sessão ou pedir o pareamento).
  // acesso-bloqueado: a conta existe, mas o app também não abriria a tela inicial (falta o código, aceitar os termos, exclusão pedida, tablet...).
  // aparelho-desconectado: o aparelho foi revogado ou não está registrado (PR 5); o widget deve apagar a sessão e pedir para conectar de novo.
  | { ok: false; erro: 'sem-login' | 'acesso-bloqueado' | 'aparelho-desconectado' }

export type DependenciasDoWidget = {
  // Cliente com o token da pessoa (RLS) e a chave de serviço. Trocáveis nos testes.
  criarClienteDoToken: (token: string) => SupabaseClient
  criarAdmin: () => SupabaseClient
  agora: () => Date
  // Este aparelho (a sessão do token) está registrado e não foi revogado? Trocável nos testes.
  aparelhoAtivo: (sessaoId: string | null, agora: Date) => Promise<boolean>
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

// Cada cartão falha sozinho: se a leitura der erro, ele some e o resto do widget segue (como na tela inicial).
async function lerCartao(id: CartaoId, c: ClientesDaHome, hoje: string, agora: string, esconder: boolean, eu: string): Promise<CartaoDoWidget | null> {
  try {
    switch (id) {
      case 'projetos-ativos':
        return cartaoDeProjetos(await lerResumoDosProjetos(c.db), esconder)
      case 'lista-de-compras':
        return cartaoDeSecoes(id, await secoesDaListaDeCompras(c.dbSemFiltro), esconder)
      case 'veiculos':
        return cartaoDeSecoes(id, await secoesDosVeiculosDaHome(c.db, hoje), esconder)
      case 'cofre':
        return cartaoDeSecoes(id, await secoesDoCofreDaHome(c.db), esconder)
      case 'proximo-compromisso':
        return cartaoDeSecoes(id, await secoesDoProximoCompromissoDaHome(c.dbSemFiltro, hoje, agora, eu), esconder)
      case 'como-esta-o-mes':
        return cartaoDoMes(await lerCaixaDoMes(c.db, mesDeHoje(), hoje), esconder)
    }
  } catch (e) {
    console.error(`falha ao ler o cartão "${id}" para o widget:`, e instanceof Error ? e.message : 'erro desconhecido')
    return null
  }
}

async function lerCartoes(ids: readonly CartaoId[], c: ClientesDaHome, hoje: string, agora: string, esconder: boolean, eu: string): Promise<CartaoDoWidget[]> {
  const lidos = await Promise.all(ids.map((id) => lerCartao(id, c, hoje, agora, esconder, eu)))
  return lidos.flatMap((l) => (l ? [l] : []))
}

// Confere o token do widget: o Supabase reconhece, a conta abriria a tela inicial do app e (PR 5) o aparelho não foi revogado.
// Serve à leitura do widget e ao registro do aparelho (o registro passa `exigirAparelho: false`, porque ainda não existe).
export async function conferirLoginDoWidget(
  token: string,
  dep: Pick<DependenciasDoWidget, 'criarClienteDoToken' | 'aparelhoAtivo' | 'agora'>,
  exigirAparelho = true,
): Promise<{ ok: true; cliente: SupabaseClient; usuario: User; sessaoId: string | null } | { ok: false; erro: 'sem-login' | 'acesso-bloqueado' | 'aparelho-desconectado' }> {
  const cliente = dep.criarClienteDoToken(token)
  // getUser confere o token com o servidor do Supabase (não confia só na assinatura).
  const { data, error } = await cliente.auth.getUser(token)
  if (error || !data.user) return { ok: false, erro: 'sem-login' }

  const estado = estadoDoUsuario(data.user, nivelDoToken(token))
  if (decidirRota('/', estado).tipo !== 'seguir') return { ok: false, erro: 'acesso-bloqueado' }

  const sessaoId = sessaoIdDoToken(token)
  if (exigirAparelho && !(await dep.aparelhoAtivo(sessaoId, dep.agora()))) return { ok: false, erro: 'aparelho-desconectado' }
  return { ok: true, cliente, usuario: data.user, sessaoId }
}

export async function lerPayloadDoWidget(token: string, opcoes: OpcoesDoWidget, dep: DependenciasDoWidget): Promise<ResultadoDoWidget> {
  const login = await conferirLoginDoWidget(token, dep)
  if (!login.ok) return login
  const { cliente, usuario } = login

  const casas = await listarCasas(cliente)
  const clientes: ClientesDaHome = { db: comFiltroDeEspaco(cliente, casaIdsDoEspaco(casas, opcoes.espaco)), dbSemFiltro: cliente, admin: dep.criarAdmin() }
  const agora = dep.agora()
  const lido = await lerItensDaHome({ clientes, usuarioId: usuario.id, espaco: opcoes.espaco, hoje: diaDeHoje() })
  // Os blocos que o widget mostra (o catálogo diz o que cada papel pode ter). As leituras já vêm protegidas contra falha.
  const escolha = escolherBlocos(opcoes.blocos, lido.papel)
  const [fichas, cartoes] = await Promise.all([
    escolha.fichas.length > 0 ? lerDadosDasFichas(clientes.db, escolha.fichas).then((d) => fichasDoWidget(escolha.fichas, d, opcoes.esconderValores)) : [],
    lerCartoes(escolha.cartoes, clientes, lido.hoje, horaDeAgora(agora), opcoes.esconderValores, usuario.id),
  ])

  return {
    ok: true,
    payload: montarPayloadDoWidget({ itens: lido.itens, hoje: lido.hoje, fora: lido.fora, espaco: opcoes.espaco, esconderValores: opcoes.esconderValores, geradoEm: agora.toISOString(), fichas, cartoes, proximosDias: escolha.proximosDias, disponiveis: blocosDisponiveis(lido.papel) }),
  }
}
