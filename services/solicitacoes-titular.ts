import {
  ERRO_FILA_NEGADA,
  ERRO_RESPOSTA_JA_FINAL,
  ERRO_RESPOSTA_NAO_ACHEI,
  ERRO_SOLICITACAO_LIMITE,
  ERRO_SOLICITACAO_SO_ADULTO,
  ERRO_SOLICITACAO_TITULAR,
  MAX_ABERTAS_POR_PESSOA,
  ehEncarregado,
  estaEmAberto,
  ordenarFila,
  prazoDaSolicitacao,
  validarPedido,
  validarResposta,
  type EntradaDaResposta,
  type EntradaDoPedido,
  type EstadoDaSolicitacao,
  type EstadoDeResposta,
  type TipoDeSolicitacao,
} from '@/lib/privacidade/solicitacoes'
import type { RespostaAcao } from './personalizacao'

// Pedidos do titular (LGPD, PR 5). O id de quem pede e o do encarregado vêm sempre da SESSÃO. Fala com o banco só pela interface
// SolicitacoesRepo (implementada em solicitacoes-titular-repo.ts com a chave de serviço).

export type FilhoDaFamilia = { id: string; nome: string | null }

export type Solicitacao = {
  id: string
  tipo: TipoDeSolicitacao
  descricao: string
  estado: EstadoDaSolicitacao
  criadaEm: string
  prazoEm: string
  respondidaEm: string | null
  resposta: string | null
  // Nome do filho, se o pedido foi feito em nome dele.
  emNomeDe: string | null
}

export type SolicitacaoNaFila = Solicitacao & {
  solicitanteNome: string | null
  solicitanteEmail: string | null
}

export type NovaSolicitacao = { userId: string; titularId: string | null; tipo: TipoDeSolicitacao; descricao: string; prazoEm: string }

export type RespostaGravada = { estado: EstadoDeResposta; resposta: string | null; respondidaPor: string; respondidaEm: string | null }

export interface SolicitacoesRepo {
  papel(userId: string): Promise<'adulto' | 'filho' | 'quadro' | null>
  // Filhos da família da pessoa (vazio se ela não tem família ou filho).
  filhosDaFamilia(userId: string): Promise<FilhoDaFamilia[]>
  // Pedidos que a pessoa abriu (os dela e os feitos em nome de um filho), do mais recente ao mais antigo.
  doSolicitante(userId: string): Promise<Solicitacao[]>
  contarEmAberto(userId: string): Promise<number>
  criar(dados: NovaSolicitacao): Promise<void>
  // Todos os pedidos, com nome e e-mail de quem pediu (só para o encarregado).
  todos(): Promise<SolicitacaoNaFila[]>
  estadoDe(id: string): Promise<EstadoDaSolicitacao | null>
  // Grava a resposta só se o pedido ainda não tinha resposta final. Devolve false se não gravou (outro já respondeu).
  responder(id: string, dados: RespostaGravada): Promise<boolean>
}

export type PaginaDoTitular = { tipo: 'nao_pode' } | { tipo: 'pode'; filhos: FilhoDaFamilia[]; pedidos: Solicitacao[] }

// Filho e tablet não abrem pedido (o adulto responsável abre, em nome do filho).
export async function lerPaginaDoTitular(repo: SolicitacoesRepo, usuarioId: string): Promise<PaginaDoTitular> {
  if ((await repo.papel(usuarioId)) !== 'adulto') return { tipo: 'nao_pode' }
  const [filhos, pedidos] = await Promise.all([repo.filhosDaFamilia(usuarioId), repo.doSolicitante(usuarioId)])
  return { tipo: 'pode', filhos, pedidos }
}

export async function abrirSolicitacao(repo: SolicitacoesRepo, usuarioId: string, entrada: EntradaDoPedido, agora: Date): Promise<RespostaAcao> {
  const v = validarPedido(entrada)
  if (!v.ok) return v
  if ((await repo.papel(usuarioId)) !== 'adulto') return { ok: false, erro: ERRO_SOLICITACAO_SO_ADULTO }
  if (v.dados.emNomeDe) {
    const filhos = await repo.filhosDaFamilia(usuarioId)
    if (!filhos.some((f) => f.id === v.dados.emNomeDe)) return { ok: false, erro: ERRO_SOLICITACAO_TITULAR }
  }
  if ((await repo.contarEmAberto(usuarioId)) >= MAX_ABERTAS_POR_PESSOA) return { ok: false, erro: ERRO_SOLICITACAO_LIMITE }
  await repo.criar({
    userId: usuarioId,
    titularId: v.dados.emNomeDe,
    tipo: v.dados.tipo,
    descricao: v.dados.descricao,
    prazoEm: prazoDaSolicitacao(agora).toISOString(),
  })
  return { ok: true }
}

// Fila do encarregado: nula para quem não é o encarregado (a tela responde como se a página não existisse).
export async function lerFila(repo: SolicitacoesRepo, usuarioId: string, env?: Record<string, string | undefined>): Promise<SolicitacaoNaFila[] | null> {
  if (!ehEncarregado(usuarioId, env)) return null
  return ordenarFila(await repo.todos())
}

export async function responderSolicitacao(
  repo: SolicitacoesRepo,
  usuarioId: string,
  entrada: EntradaDaResposta,
  agora: Date,
  env?: Record<string, string | undefined>,
): Promise<RespostaAcao> {
  if (!ehEncarregado(usuarioId, env)) return { ok: false, erro: ERRO_FILA_NEGADA }
  const v = validarResposta(entrada)
  if (!v.ok) return v
  const atual = await repo.estadoDe(v.dados.id)
  if (!atual) return { ok: false, erro: ERRO_RESPOSTA_NAO_ACHEI }
  if (!estaEmAberto(atual)) return { ok: false, erro: ERRO_RESPOSTA_JA_FINAL }
  const final = v.dados.estado !== 'em_andamento'
  const gravou = await repo.responder(v.dados.id, {
    estado: v.dados.estado,
    resposta: v.dados.resposta,
    respondidaPor: usuarioId,
    respondidaEm: final ? agora.toISOString() : null,
  })
  return gravou ? { ok: true } : { ok: false, erro: ERRO_RESPOSTA_JA_FINAL }
}
