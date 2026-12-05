import {
  confirmouExclusao,
  dataDaExecucao,
  destinoDaFamilia,
  ERRO_EXCLUSAO_JA_PEDIDA,
  ERRO_EXCLUSAO_SEM_CONFIRMAR,
  ERRO_EXCLUSAO_SEM_PEDIDO,
  ERRO_EXCLUSAO_SO_ADULTO,
  type DestinoDaFamilia,
  type MembroDaFamilia,
} from '@/lib/privacidade/exclusao'
import type { RespostaAcao } from './personalizacao'

// Excluir a própria conta (LGPD, PR 4): pedir, ver a situação e cancelar durante a carência. A execução (depois dos 30 dias) está em
// exclusao-conta-executar.ts. Só adulto pede. O id vem sempre da sessão. Fala com o banco só pela interface ExclusaoRepo.

export type PedidoDeExclusao = { id: string; executarEm: string; desconectarBancos: boolean }

export interface ExclusaoRepo {
  papel(userId: string): Promise<'adulto' | 'filho' | 'quadro' | null>
  // Os membros da família da pessoa (vazio se ela não tem família).
  membrosDaFamilia(userId: string): Promise<MembroDaFamilia[]>
  // Quantos bancos da Família ela autorizou (Open Finance) e ainda estão valendo.
  bancosAutorizadosNaFamilia(userId: string): Promise<number>
  pedidoAtivo(userId: string): Promise<PedidoDeExclusao | null>
  // Grava o pedido, pausa a leitura dos bancos do Meu e marca a conta como suspensa. Desfaz o que fez se uma etapa falhar.
  agendar(userId: string, dados: { executarEm: string; desconectarBancos: boolean }): Promise<void>
  // Marca o pedido como cancelado, volta a ler os bancos do Meu que o pedido pausou e tira a marca da conta. Pode ser repetido.
  cancelar(userId: string): Promise<void>
}

export type SituacaoDaExclusao =
  | { tipo: 'nao_pode' }
  | { tipo: 'pedido'; pedido: PedidoDeExclusao }
  | { tipo: 'pode_pedir'; destino: DestinoDaFamilia; herdeiroNome: string | null; bancosAutorizados: number }

export async function lerSituacaoDaExclusao(repo: ExclusaoRepo, usuarioId: string): Promise<SituacaoDaExclusao> {
  const pedido = await repo.pedidoAtivo(usuarioId)
  if (pedido) return { tipo: 'pedido', pedido }
  if ((await repo.papel(usuarioId)) !== 'adulto') return { tipo: 'nao_pode' }
  const [membros, bancosAutorizados] = await Promise.all([repo.membrosDaFamilia(usuarioId), repo.bancosAutorizadosNaFamilia(usuarioId)])
  const destino = destinoDaFamilia(usuarioId, membros)
  return { tipo: 'pode_pedir', destino, herdeiroNome: destino.tipo === 'passa_ao_filho' ? destino.herdeiroNome : null, bancosAutorizados }
}

export type EntradaDaExclusao = { confirmacao: unknown; entendi: unknown; desconectarBancos: unknown }

export async function agendarExclusao(repo: ExclusaoRepo, usuarioId: string, entrada: EntradaDaExclusao, agora: Date): Promise<RespostaAcao> {
  if (entrada.entendi !== true || !confirmouExclusao(entrada.confirmacao)) return { ok: false, erro: ERRO_EXCLUSAO_SEM_CONFIRMAR }
  if ((await repo.papel(usuarioId)) !== 'adulto') return { ok: false, erro: ERRO_EXCLUSAO_SO_ADULTO }
  if (await repo.pedidoAtivo(usuarioId)) return { ok: false, erro: ERRO_EXCLUSAO_JA_PEDIDA }
  await repo.agendar(usuarioId, { executarEm: dataDaExecucao(agora).toISOString(), desconectarBancos: entrada.desconectarBancos === true })
  return { ok: true }
}

export async function cancelarExclusao(repo: ExclusaoRepo, usuarioId: string): Promise<RespostaAcao> {
  // Mesmo sem pedido ativo, repetir é seguro: tira a marca da conta se ela tiver ficado para trás.
  const havia = await repo.pedidoAtivo(usuarioId)
  await repo.cancelar(usuarioId)
  return havia ? { ok: true } : { ok: false, erro: ERRO_EXCLUSAO_SEM_PEDIDO }
}
