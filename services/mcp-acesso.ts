import { ehContaDeTablet } from '@/lib/familia/tablet'
import { precisaTrocarSenha } from '@/lib/familia/filho'
import { precisaAceitar } from '@/lib/legal/aceite'
import { podeAtender, TEXTO_DA_RECUSA } from '@/lib/mcp/acesso'
import { excedeuChamadasPorMinuto } from '@/lib/mcp/limite'
import { permissaoDaConexao, type PermissaoDaConexao } from '@/lib/mcp/permissao'
import { precisaGravarUso } from '@/lib/muse/chave'
import { exclusaoAgendada } from '@/lib/privacidade/exclusao'
import { ehUuid } from '@/lib/widget/aparelhos'
import type { ConexoesRepo } from './conexoes-mcp'

// Conector do Claude, PR 3: quem está chamando o servidor MCP. O token (OAuth do Supabase) diz quem é a pessoa (`sub`) e qual
// aplicativo (`client_id`); a conexão guardada no consentimento diz o que ele pode. Qualquer dúvida recusa, sem dado.
// O token não precisa trazer o 2º fator: a conexão só existe se a pessoa aprovou com senha e código (docs/passagem-mcp.md).

export type ClaimsDoToken = { sub: string; clientId: string | null }
export interface Verificador {
  // Confere a assinatura e a validade do token no Supabase. Token ruim ou vencido = nulo.
  claims(token: string): Promise<ClaimsDoToken | null>
}

export type ContextoDoMcp = { userId: string; casaId: string; conexaoId: string; permissao: PermissaoDaConexao }
export type ResultadoDoAcesso =
  | { ok: true; ctx: ContextoDoMcp }
  // 401 = o Claude renova o token ou leva a pessoa ao login; 403 = a pessoa precisa resolver no Levia; 429 = espere um minuto.
  | { ok: false; status: 401 | 403 | 429 | 500; texto: string }

export const TEXTO_TOKEN_INVALIDO = 'Entre de novo no Levia pelo Claude.'
export const TEXTO_MUITAS_CHAMADAS = 'Pedidos demais ao Levia em um minuto. Tente de novo em instantes.'
export const TEXTO_FALHA = 'O Levia não conseguiu responder agora. Tente de novo em instantes.'

export async function autenticarNoMcp(dep: { verificador: Verificador; repo: ConexoesRepo }, token: string, agora: Date): Promise<ResultadoDoAcesso> {
  const claims = await dep.verificador.claims(token).catch(() => null)
  // Token de sessão do app (sem client_id) não serve: só o token que um aplicativo conectado recebeu.
  if (!claims || !ehUuid(claims.sub) || !ehUuid(claims.clientId)) return { ok: false, status: 401, texto: TEXTO_TOKEN_INVALIDO }
  try {
    const conexao = await dep.repo.ativaDe(claims.sub, claims.clientId)
    const meta = conexao ? await dep.repo.metadadosDaConta(claims.sub) : null
    const tablet = ehContaDeTablet(meta)
    const casaAtual = conexao ? await dep.repo.casaFamiliaDoAdulto(claims.sub) : null
    const decisao = podeAtender({
      conexaoAtiva: conexao !== null,
      // A conexão foi aprovada com senha e código: é ela que vale como 2º fator.
      nivel: conexao ? 'aal2' : null,
      papel: conexao ? await dep.repo.papel(claims.sub) : null,
      ehTablet: tablet,
      precisaTrocarSenha: meta === null || precisaTrocarSenha(meta),
      precisaAceitarTermos: meta === null || precisaAceitar(meta, tablet),
      exclusaoAgendada: meta === null || exclusaoAgendada(meta),
      // Saiu da família, ou a casa mudou: a conexão não vale para outra casa.
      casaId: casaAtual && conexao && casaAtual === conexao.casaId ? casaAtual : null,
    })
    if (!decisao.ok || !conexao) return { ok: false, status: 403, texto: TEXTO_DA_RECUSA[decisao.ok ? 'sem-conexao' : decisao.motivo] }
    if (excedeuChamadasPorMinuto(await dep.repo.contarChamada(conexao.id))) return { ok: false, status: 429, texto: TEXTO_MUITAS_CHAMADAS }
    if (precisaGravarUso(conexao.ultimoUsoEm, agora)) await dep.repo.gravarUso(conexao.id, agora.toISOString()).catch(() => {})
    return { ok: true, ctx: { userId: claims.sub, casaId: decisao.casaId, conexaoId: conexao.id, permissao: permissaoDaConexao(conexao.permissao) } }
  } catch (e) {
    console.error('Falha ao autenticar no MCP:', e instanceof Error ? e.message : 'erro desconhecido')
    return { ok: false, status: 500, texto: TEXTO_FALHA }
  }
}
