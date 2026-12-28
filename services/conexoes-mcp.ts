import { contaPodeUsarMuse } from './chaves-muse'
import {
  DIAS_DA_CONEXAO_DESLIGADA,
  LIMITE_DE_CONEXOES_ATIVAS,
  avisoDoCliente,
  idDaAutorizacao,
  nomeDoCliente,
  retornoConfere,
  retornoDoCliente,
} from '@/lib/mcp/consentimento'
import { permissaoDaConexao, type PermissaoDaConexao } from '@/lib/mcp/permissao'
import { ehUuid } from '@/lib/widget/aparelhos'

// Conexões do Claude (e de outros clientes OAuth) ao Levia, PR 2 (docs/passagem-mcp.md): carregar, aprovar e recusar o
// consentimento, listar e desligar. O id de quem pede vem sempre da sessão (senha + código), nunca do pedido.
// Fala com o banco pela interface ConexoesRepo (conexoes-mcp-repo.ts, chave de serviço) e com o servidor OAuth do Supabase
// pela interface OAuthDoUsuario (com a sessão da própria pessoa).

export const ERRO_CONEXAO_SEM_PERMISSAO = 'Só adultos da família, com senha e código, podem conectar o Levia a outro aplicativo.'
export const ERRO_CONEXAO_SEM_FAMILIA = 'Não encontrei a casa da sua família. Abra o Levia e confira a Família.'
export const ERRO_CONEXAO_PEDIDO = 'Este pedido de conexão não vale mais. Volte ao aplicativo e tente conectar de novo.'
export const ERRO_CONEXAO_RETORNO = 'O endereço de volta deste pedido não é seguro. A conexão foi recusada.'
export const ERRO_CONEXAO_LIMITE = `Você já tem ${LIMITE_DE_CONEXOES_ATIVAS} conexões ativas. Desligue uma em Configurações antes de conectar outra.`
export const ERRO_CONEXAO_NAO_ACHEI = 'Não encontrei essa conexão. Atualize a tela e tente de novo.'
export const ERRO_CONEXAO_FALHA = 'Não foi possível concluir agora. Tente de novo em instantes.'

export type PapelDaPessoa = 'adulto' | 'filho' | 'quadro' | null

export type LinhaDaConexao = {
  id: string
  userId: string
  casaId: string
  clientId: string
  nomeDoCliente: string
  hostDoRetorno: string
  permissao: PermissaoDaConexao
  criadaEm: string
  ultimoUsoEm: string | null
  desligadaEm: string | null
}

export interface ConexoesRepo {
  // A conexão ativa (não desligada) da pessoa com esse cliente, se houver.
  ativaDe(userId: string, clientId: string): Promise<LinhaDaConexao | null>
  porId(id: string): Promise<LinhaDaConexao | null>
  // Todas as conexões ativas da pessoa, da mais nova para a mais antiga.
  ativasDe(userId: string): Promise<LinhaDaConexao[]>
  criar(dados: { userId: string; casaId: string; clientId: string; nomeDoCliente: string; hostDoRetorno: string; permissao: PermissaoDaConexao }): Promise<void>
  // Reconectar o mesmo cliente: atualiza nome, endereço e permissão da conexão ativa.
  atualizar(id: string, dados: { nomeDoCliente: string; hostDoRetorno: string; permissao: PermissaoDaConexao }): Promise<void>
  marcarDesligada(id: string, quando: string): Promise<void>
  // Apaga as desligadas antes do instante dado (histórico curto).
  apagarDesligadasAntes(userId: string, antesDe: string): Promise<void>
  papel(userId: string): Promise<PapelDaPessoa>
  casaFamiliaDoAdulto(userId: string): Promise<string | null>
  metadadosDaConta(userId: string): Promise<Record<string, unknown> | null>
  // Conta mais uma chamada da conexão no minuto atual e devolve o total do minuto (já com esta).
  contarChamada(conexaoId: string): Promise<number>
  gravarUso(conexaoId: string, quando: string): Promise<void>
}

// O que o servidor OAuth do Supabase responde sobre um pedido, já sem a forma da biblioteca.
export type DetalhesDoPedido = { tipo: 'pedido'; authorizationId: string; clientId: string; nome: unknown; redirectUri: unknown } | { tipo: 'ja-aprovado'; url: string }

export interface OAuthDoUsuario {
  detalhes(authorizationId: string): Promise<DetalhesDoPedido | null>
  // Devolvem o endereço de volta (com o código ou com o erro), sem levar o navegador até ele.
  aprovar(authorizationId: string): Promise<string | null>
  recusar(authorizationId: string): Promise<string | null>
  revogar(clientId: string): Promise<boolean>
}

export type Pedido = { userId: string; nivel: 'aal1' | 'aal2' | null; agora: Date }
type Dependencias = { repo: ConexoesRepo; oauth: OAuthDoUsuario }
type Erro = { ok: false; erro: string }

const antesDe = (agora: Date) => new Date(agora.getTime() - DIAS_DA_CONEXAO_DESLIGADA * 24 * 60 * 60 * 1000).toISOString()

// Adulto, com o código, conta em dia (mesma régua da chave do Muse) e com casa Família. Devolve a casa ou o erro.
async function quemPode(repo: ConexoesRepo, p: Pedido): Promise<{ ok: true; casaId: string } | Erro> {
  if (p.nivel !== 'aal2' || (await repo.papel(p.userId)) !== 'adulto') return { ok: false, erro: ERRO_CONEXAO_SEM_PERMISSAO }
  if (!contaPodeUsarMuse(await repo.metadadosDaConta(p.userId))) return { ok: false, erro: ERRO_CONEXAO_SEM_PERMISSAO }
  const casaId = await repo.casaFamiliaDoAdulto(p.userId)
  return casaId ? { ok: true, casaId } : { ok: false, erro: ERRO_CONEXAO_SEM_FAMILIA }
}

// ---- consentimento ----

export type TelaDoConsentimento =
  | { tipo: 'pedido'; authorizationId: string; cliente: string; host: string; aviso: string | null; reconectando: boolean }
  | { tipo: 'redirecionar'; url: string }
  | { tipo: 'erro'; erro: string }

export async function carregarConsentimento(dep: Dependencias, p: Pedido, idBruto: unknown): Promise<TelaDoConsentimento> {
  const pode = await quemPode(dep.repo, p)
  if (!pode.ok) return { tipo: 'erro', erro: pode.erro }
  const id = idDaAutorizacao(idBruto)
  if (!id) return { tipo: 'erro', erro: ERRO_CONEXAO_PEDIDO }
  const d = await dep.oauth.detalhes(id)
  if (!d) return { tipo: 'erro', erro: ERRO_CONEXAO_PEDIDO }
  // Já aprovado antes: o Supabase devolve o endereço de volta pronto. Só seguimos se ele for seguro.
  if (d.tipo === 'ja-aprovado') return retornoDoCliente(d.url) ? { tipo: 'redirecionar', url: d.url } : { tipo: 'erro', erro: ERRO_CONEXAO_RETORNO }
  const retorno = retornoDoCliente(d.redirectUri)
  if (!retorno) return { tipo: 'erro', erro: ERRO_CONEXAO_RETORNO }
  const cliente = nomeDoCliente(d.nome)
  const reconectando = (await dep.repo.ativaDe(p.userId, d.clientId)) !== null
  return { tipo: 'pedido', authorizationId: d.authorizationId, cliente, host: retorno.host, aviso: avisoDoCliente(cliente, retorno), reconectando }
}

// Aprovar: confere tudo de novo no servidor (nada vem da tela além do id e da permissão), aprova no Supabase e guarda a conexão.
// Se guardar falhar, desfaz a aprovação: sem conexão guardada o conector não atende, e a pessoa não fica com um acesso que não vê.
export async function aprovarConsentimento(dep: Dependencias, p: Pedido, idBruto: unknown, permissaoBruta: unknown): Promise<{ ok: true; url: string } | Erro> {
  const pode = await quemPode(dep.repo, p)
  if (!pode.ok) return pode
  const id = idDaAutorizacao(idBruto)
  if (!id) return { ok: false, erro: ERRO_CONEXAO_PEDIDO }
  const d = await dep.oauth.detalhes(id)
  if (!d || d.tipo !== 'pedido' || !ehUuid(d.clientId)) return { ok: false, erro: ERRO_CONEXAO_PEDIDO }
  const retorno = retornoDoCliente(d.redirectUri)
  if (!retorno) return { ok: false, erro: ERRO_CONEXAO_RETORNO }

  await dep.repo.apagarDesligadasAntes(p.userId, antesDe(p.agora)).catch(() => {})
  const existente = await dep.repo.ativaDe(p.userId, d.clientId)
  if (!existente && (await dep.repo.ativasDe(p.userId)).length >= LIMITE_DE_CONEXOES_ATIVAS) return { ok: false, erro: ERRO_CONEXAO_LIMITE }

  const url = await dep.oauth.aprovar(id)
  if (!url || !retornoConfere(url, d.redirectUri)) {
    if (url) await dep.oauth.revogar(d.clientId).catch(() => false)
    return { ok: false, erro: url ? ERRO_CONEXAO_RETORNO : ERRO_CONEXAO_PEDIDO }
  }

  // A permissão vem da escolha na tela; qualquer valor que não seja "leitura_e_escrita" vira leitura.
  const dados = { nomeDoCliente: nomeDoCliente(d.nome), hostDoRetorno: retorno.host, permissao: permissaoDaConexao(permissaoBruta) }
  try {
    if (existente) await dep.repo.atualizar(existente.id, dados)
    else await dep.repo.criar({ userId: p.userId, casaId: pode.casaId, clientId: d.clientId, ...dados })
  } catch (e) {
    await dep.oauth.revogar(d.clientId).catch(() => false)
    throw e
  }
  return { ok: true, url }
}

export async function recusarConsentimento(dep: Dependencias, p: Pedido, idBruto: unknown): Promise<{ ok: true; url: string } | Erro> {
  const id = idDaAutorizacao(idBruto)
  if (!id || !p.userId) return { ok: false, erro: ERRO_CONEXAO_PEDIDO }
  const d = await dep.oauth.detalhes(id)
  if (!d || d.tipo !== 'pedido') return { ok: false, erro: ERRO_CONEXAO_PEDIDO }
  const url = await dep.oauth.recusar(id)
  if (!url || !retornoConfere(url, d.redirectUri)) return { ok: false, erro: ERRO_CONEXAO_PEDIDO }
  return { ok: true, url }
}

// ---- Configurações > Claude ----

export type ConexaoNaLista = { id: string; cliente: string; host: string; permissao: PermissaoDaConexao; criadaEm: string; ultimoUsoEm: string | null }

const paraLista = (c: LinhaDaConexao): ConexaoNaLista => ({ id: c.id, cliente: c.nomeDoCliente, host: c.hostDoRetorno, permissao: c.permissao, criadaEm: c.criadaEm, ultimoUsoEm: c.ultimoUsoEm })

export async function listarConexoes(repo: ConexoesRepo, p: Pedido): Promise<{ ok: true; conexoes: ConexaoNaLista[] } | Erro> {
  const pode = await quemPode(repo, p)
  if (!pode.ok) return pode
  await repo.apagarDesligadasAntes(p.userId, antesDe(p.agora)).catch(() => {})
  return { ok: true, conexoes: (await repo.ativasDe(p.userId)).map(paraLista) }
}

// Desligar: primeiro revoga no Supabase (apaga as sessões e o consentimento daquele cliente); só depois marca desligada.
// Se revogar falhar, nada muda e a pessoa tenta de novo: uma conexão marcada desligada com o consentimento vivo deixaria o
// cliente reconectar sem a tela de consentimento.
export async function desligarConexao(dep: Dependencias, p: Pedido, id: unknown): Promise<{ ok: true } | Erro> {
  if (p.nivel !== 'aal2') return { ok: false, erro: ERRO_CONEXAO_SEM_PERMISSAO }
  if (!ehUuid(id)) return { ok: false, erro: ERRO_CONEXAO_NAO_ACHEI }
  const linha = await dep.repo.porId(id)
  // Cada um desliga só as próprias conexões; a de outra pessoa é tratada como inexistente.
  if (!linha || linha.userId !== p.userId || linha.desligadaEm) return { ok: false, erro: ERRO_CONEXAO_NAO_ACHEI }
  if (!(await dep.oauth.revogar(linha.clientId))) return { ok: false, erro: ERRO_CONEXAO_FALHA }
  await dep.repo.marcarDesligada(linha.id, p.agora.toISOString())
  return { ok: true }
}
