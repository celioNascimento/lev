import { randomBytes } from 'node:crypto'
import { ehContaDeTablet } from '@/lib/familia/tablet'
import { precisaTrocarSenha } from '@/lib/familia/filho'
import { precisaAceitar } from '@/lib/legal/aceite'
import { exclusaoAgendada } from '@/lib/privacidade/exclusao'
import {
  BYTES_DA_CHAVE,
  chaveDoCabecalho,
  estadoDaChave,
  expiracaoDaChave,
  gerarChave,
  hashDaChave,
  podeCriarChave,
  podeGerirChaves,
  precisaGravarUso,
  validarNomeDaChave,
} from '@/lib/muse/chave'
import { escopoDaChave, type EscopoDaChave } from '@/lib/muse/agenda-pedidos'
import { ehUuid } from '@/lib/widget/aparelhos'

// Chaves do Muse (PR 2): gerar, listar, revogar e autenticar. Só leitura do Levia pelo Muse.
// O id de quem pede vem sempre do login (sessão do site), nunca do pedido. Fala com o banco só pela interface ChavesRepo
// (chaves-muse-repo.ts, com a chave de serviço). A chave inteira só existe na resposta de `criarChave`, uma vez.

export const DIAS_DA_CHAVE_ANTIGA = 30

export const ERRO_MUSE_SEM_PERMISSAO = 'Só adultos, com o código de segurança, podem gerenciar chaves do Muse.'
export const ERRO_MUSE_SEM_FAMILIA = 'Não encontrei a casa da sua família. Entre de novo e tente outra vez.'
export const ERRO_MUSE_NAO_ACHEI = 'Não encontrei essa chave. Atualize a tela e tente de novo.'
export const ERRO_MUSE_FALHA = 'Não foi possível concluir agora. Tente de novo em instantes.'

export type LinhaDaChave = {
  id: string
  userId: string
  casaId: string
  nome: string
  prefixo: string
  hash: string
  // O que a chave pode fazer: só ler ou também propor compromissos (docs/passagem-muse-agenda.md).
  escopo: EscopoDaChave
  criadaEm: string
  expiraEm: string
  ultimoUsoEm: string | null
  revogadaEm: string | null
}

export type PapelDaPessoa = 'adulto' | 'filho' | 'quadro' | null

export interface ChavesRepo {
  porHash(hash: string): Promise<LinhaDaChave | null>
  porId(id: string): Promise<LinhaDaChave | null>
  // Todas as chaves da pessoa (ativas, expiradas e revogadas ainda dentro dos 30 dias), da mais nova para a mais antiga.
  deUsuario(userId: string): Promise<LinhaDaChave[]>
  criar(dados: { userId: string; casaId: string; nome: string; prefixo: string; hash: string; escopo: EscopoDaChave; expiraEm: string }): Promise<void>
  gravarUso(id: string, quando: string): Promise<void>
  marcarRevogada(id: string, quando: string): Promise<void>
  // Apaga as revogadas ou expiradas antes do instante dado.
  apagarAntigas(userId: string, antesDe: string): Promise<void>
  papel(userId: string): Promise<PapelDaPessoa>
  // A casa Família em que a pessoa é adulto (nula se não houver).
  casaFamiliaDoAdulto(userId: string): Promise<string | null>
  // O app_metadata da conta (nulo se a conta não existe mais).
  metadadosDaConta(userId: string): Promise<Record<string, unknown> | null>
  // Conta mais um pedido da chave no minuto atual e devolve o total do minuto (já com este pedido).
  contarPedido(chaveId: string): Promise<number>
}

export type ChaveNaLista = { id: string; nome: string; prefixo: string; escopo: EscopoDaChave; criadaEm: string; expiraEm: string; ultimoUsoEm: string | null; estado: 'ativa' | 'expirada' | 'revogada' }

const paraLista = (c: LinhaDaChave, agora: Date): ChaveNaLista => ({
  id: c.id,
  nome: c.nome,
  prefixo: c.prefixo,
  escopo: c.escopo,
  criadaEm: c.criadaEm,
  expiraEm: c.expiraEm,
  ultimoUsoEm: c.ultimoUsoEm,
  estado: estadoDaChave(c, agora),
})

const antesDe = (agora: Date) => new Date(agora.getTime() - DIAS_DA_CHAVE_ANTIGA * 24 * 60 * 60 * 1000).toISOString()

export type Pedido = { userId: string; nivel: 'aal1' | 'aal2' | null; agora: Date }

async function adultoComSegundoFator(repo: ChavesRepo, p: Pedido): Promise<boolean> {
  return podeGerirChaves({ papel: await repo.papel(p.userId), nivel: p.nivel })
}

export async function listarChaves(repo: ChavesRepo, p: Pedido): Promise<{ ok: true; chaves: ChaveNaLista[] } | { ok: false; erro: string }> {
  if (!(await adultoComSegundoFator(repo, p))) return { ok: false, erro: ERRO_MUSE_SEM_PERMISSAO }
  await repo.apagarAntigas(p.userId, antesDe(p.agora)).catch(() => {})
  const linhas = await repo.deUsuario(p.userId)
  return { ok: true, chaves: linhas.map((l) => paraLista(l, p.agora)) }
}

// `aleatorio` e `teste` são trocáveis só para os testes e para a homologação (chave de 7 dias, decidida pelo servidor, nunca pelo pedido).
export async function criarChave(
  repo: ChavesRepo,
  p: Pedido,
  entrada: { nome?: unknown; escopo?: unknown },
  opcoes: { teste?: boolean; aleatorio?: () => Uint8Array } = {},
): Promise<{ ok: true; chave: string; item: ChaveNaLista } | { ok: false; erro: string }> {
  if (!(await adultoComSegundoFator(repo, p))) return { ok: false, erro: ERRO_MUSE_SEM_PERMISSAO }
  const nome = validarNomeDaChave(entrada.nome)
  if (!nome.ok) return nome
  const casaId = await repo.casaFamiliaDoAdulto(p.userId)
  if (!casaId) return { ok: false, erro: ERRO_MUSE_SEM_FAMILIA }
  await repo.apagarAntigas(p.userId, antesDe(p.agora)).catch(() => {})
  const limite = podeCriarChave(await repo.deUsuario(p.userId), p.agora)
  if (!limite.ok) return limite
  const g = gerarChave((opcoes.aleatorio ?? (() => randomBytes(BYTES_DA_CHAVE)))())
  const expiraEm = expiracaoDaChave(p.agora, opcoes.teste).toISOString()
  // O escopo vem da escolha da pessoa na tela; qualquer valor que não seja "agenda" vira "leitura".
  await repo.criar({ userId: p.userId, casaId, nome: nome.nome, prefixo: g.prefixo, hash: g.hash, escopo: escopoDaChave(entrada.escopo), expiraEm })
  const criada = await repo.porHash(g.hash)
  if (!criada) return { ok: false, erro: ERRO_MUSE_FALHA }
  return { ok: true, chave: g.chave, item: paraLista(criada, p.agora) }
}

export async function revogarChave(repo: ChavesRepo, p: Pedido, id: unknown): Promise<{ ok: true } | { ok: false; erro: string }> {
  if (!(await adultoComSegundoFator(repo, p))) return { ok: false, erro: ERRO_MUSE_SEM_PERMISSAO }
  if (!ehUuid(id)) return { ok: false, erro: ERRO_MUSE_NAO_ACHEI }
  const linha = await repo.porId(id)
  // Cada um revoga só as próprias chaves; chave de outra pessoa é tratada como inexistente.
  if (!linha || linha.userId !== p.userId) return { ok: false, erro: ERRO_MUSE_NAO_ACHEI }
  if (!linha.revogadaEm) await repo.marcarRevogada(linha.id, p.agora.toISOString())
  return { ok: true }
}

// ---- lado do Muse (a chave no cabeçalho) ----

export type CodigoDeErro = 'sem-chave' | 'chave-invalida' | 'falha-interna'
export type ResultadoDaChave = { ok: true; chaveId: string; userId: string; casaId: string; escopo: EscopoDaChave } | { ok: false; erro: CodigoDeErro }

// A conta da chave ainda abriria a tela inicial? Mesmas regras da barreira do app, sem a parte do login por sessão:
// tablet, senha provisória, textos não aceitos e exclusão agendada fecham a chave.
export function contaPodeUsarMuse(appMetadata: Record<string, unknown> | null): boolean {
  if (!appMetadata) return false
  const tablet = ehContaDeTablet(appMetadata)
  return !tablet && !precisaTrocarSenha(appMetadata) && !precisaAceitar(appMetadata, tablet) && !exclusaoAgendada(appMetadata)
}

// Qualquer dúvida (chave desconhecida, revogada, expirada, pessoa que não é mais adulto, casa trocada, conta bloqueada) = recusa, sem dado.
// Não diz qual foi o motivo: quem não tem chave válida não aprende nada sobre as chaves que existem.
export async function autenticarChave(repo: ChavesRepo, cabecalho: string | null | undefined, agora: Date): Promise<ResultadoDaChave> {
  if (!cabecalho?.trim()) return { ok: false, erro: 'sem-chave' }
  const chave = chaveDoCabecalho(cabecalho)
  if (!chave) return { ok: false, erro: 'chave-invalida' }
  try {
    const linha = await repo.porHash(hashDaChave(chave))
    if (!linha || estadoDaChave(linha, agora) !== 'ativa') return { ok: false, erro: 'chave-invalida' }
    if ((await repo.papel(linha.userId)) !== 'adulto') return { ok: false, erro: 'chave-invalida' }
    // A chave só vale para a casa Família em que a pessoa ainda é adulto (saiu da família = chave morta).
    if ((await repo.casaFamiliaDoAdulto(linha.userId)) !== linha.casaId) return { ok: false, erro: 'chave-invalida' }
    if (!contaPodeUsarMuse(await repo.metadadosDaConta(linha.userId))) return { ok: false, erro: 'chave-invalida' }
    if (precisaGravarUso(linha.ultimoUsoEm, agora)) await repo.gravarUso(linha.id, agora.toISOString()).catch(() => {})
    return { ok: true, chaveId: linha.id, userId: linha.userId, casaId: linha.casaId, escopo: linha.escopo }
  } catch {
    return { ok: false, erro: 'falha-interna' }
  }
}
