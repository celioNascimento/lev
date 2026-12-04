import { CADASTRO_FECHADO } from '@/lib/familia/chave'
import { gerarCodigoDoTablet, gerarSenhaDoTablet, gerarSufixoDoTablet, hashDoCodigoDoTablet } from '@/lib/familia/codigo'
import { nomeDaPessoa, type MembroGestao } from '@/lib/familia/gestao'
import { codigoDoTabletComFormatoValido, formatarCodigoDoTablet, loginDoTablet, MAX_TABLETS, normalizarCodigoDoTablet, prazoDoCodigoDoTablet, validarNomeDoTablet, vagasDeTablet } from '@/lib/familia/tablet'
import type { ContextoGestao } from './familia-gestao'
import type { RespostaAcao } from './personalizacao'

// Tablet da família: o adulto autorizado gera um código de uso único (10 min) e digita no tablet; o tablet vira um login de papel 'quadro'
// (só lê o Quadro, sem segundo fator). O adulto também desliga o tablet com um toque. Fala com o banco só pela interface TabletRepo.
// O código só existe na tela de quem gerou; o banco guarda o hash.

export type CodigoReservado = { id: string; casaId: string; nome: string }
export type ResultadoLoginDoTablet = { userId: string } | { erro: 'login_em_uso' | 'falha' }

export interface TabletRepo {
  aberto(): boolean
  contexto(): Promise<ContextoGestao | null>
  // Leituras com a chave de serviço; só chamar depois de contexto() confirmar que quem pede pode gerir.
  membros(casaId: string): Promise<MembroGestao[]>
  contarCodigosAtivos(casaId: string, agora: Date): Promise<number>
  criarCodigo(casaId: string, ator: string, hash: string, nome: string, expiraEm: Date): Promise<void>
  // Parte pública (chave de serviço, sem login): só o código vale.
  // Reserva o código de forma atômica: só um pareamento consegue. Devolve nulo se já foi usado, cancelado ou venceu.
  reservar(hash: string, agora: Date): Promise<CodigoReservado | null>
  liberar(id: string): Promise<void>
  criarLogin(email: string, senha: string): Promise<ResultadoLoginDoTablet>
  apagarLogin(userId: string): Promise<void>
  concluir(codigoId: string, userId: string): Promise<void>
  // Tira o tablet da família (na hora) e apaga o login dele.
  desligar(casaId: string, ator: string, alvo: string): Promise<void>
}

const NAO_AUTORIZADO: RespostaAcao = { ok: false, erro: 'Não foi possível confirmar o seu acesso. Entre de novo.' }
const SEM_PERMISSAO: RespostaAcao = { ok: false, erro: 'Só um adulto autorizado a gerir a família pode fazer isso.' }
const ID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
export const CODIGO_DO_TABLET_INVALIDO = { ok: false as const, erro: 'Esse código não vale mais. Peça um novo a um adulto da família.' }
const LIMITE_ATINGIDO = { ok: false as const, erro: `A família já tem o máximo de ${MAX_TABLETS} tablets. Desligue um antes de parear outro.` }

type Autorizado = { ok: true; ctx: ContextoGestao }
async function autorizar(r: TabletRepo): Promise<Autorizado | RespostaAcao> {
  if (!r.aberto()) return CADASTRO_FECHADO
  const ctx = await r.contexto()
  if (!ctx) return NAO_AUTORIZADO
  if (ctx.papel !== 'adulto' || !ctx.podeGerir) return SEM_PERMISSAO
  return { ok: true, ctx }
}
const naoAutorizado = (a: Autorizado | RespostaAcao): a is RespostaAcao => !('ctx' in a)

export type RespostaCriarCodigo = { ok: true; codigo: string; nome: string; expiraEm: string } | { ok: false; erro: string }

// O adulto autorizado gera o código (já formatado "ABCD-EFGH" para ler e digitar).
export async function criarCodigoDoTablet(r: TabletRepo, usuarioId: string, e: { nome: unknown }, agora: Date, gerar: () => string = gerarCodigoDoTablet): Promise<RespostaCriarCodigo> {
  const nome = validarNomeDoTablet(e.nome)
  if (!nome.ok) return nome
  const a = await autorizar(r)
  if (naoAutorizado(a)) return a as RespostaCriarCodigo
  const pareados = (await r.membros(a.ctx.casaId)).filter((m) => m.papel === 'quadro').length
  const ativos = await r.contarCodigosAtivos(a.ctx.casaId, agora)
  if (vagasDeTablet(pareados, ativos) < 1) return LIMITE_ATINGIDO
  const codigo = gerar()
  const expiraEm = prazoDoCodigoDoTablet(agora)
  await r.criarCodigo(a.ctx.casaId, usuarioId, hashDoCodigoDoTablet(codigo), nome.valor, expiraEm)
  return { ok: true, codigo: formatarCodigoDoTablet(codigo), nome: nome.valor, expiraEm: expiraEm.toISOString() }
}

// Para a tela de gestão: os tablets pareados (o nome foi dado por quem gerou o código).
export async function lerTablets(r: TabletRepo): Promise<MembroGestao[] | null> {
  if (!r.aberto()) return null
  const ctx = await r.contexto()
  if (!ctx || ctx.papel !== 'adulto' || !ctx.podeGerir) return null
  return (await r.membros(ctx.casaId)).filter((m) => m.papel === 'quadro')
}

export async function desligarTablet(r: TabletRepo, usuarioId: string, alvoId: unknown): Promise<RespostaAcao> {
  const a = await autorizar(r)
  if (naoAutorizado(a)) return a
  if (typeof alvoId !== 'string' || !ID.test(alvoId)) return { ok: false, erro: 'Escolha um tablet.' }
  const alvo = (await r.membros(a.ctx.casaId)).find((m) => m.userId === alvoId)
  if (!alvo || alvo.papel !== 'quadro') return { ok: false, erro: 'Esse tablet não faz parte da família.' }
  try {
    await r.desligar(a.ctx.casaId, usuarioId, alvo.userId)
    return { ok: true }
  } catch (e) {
    if (e instanceof Error && e.message.includes('não faz parte da família')) return { ok: false, erro: `${nomeDaPessoa(alvo)} já estava desligado.` }
    throw e
  }
}

export type ResultadoPareamento = { ok: true; email: string; senha: string } | { ok: false; erro: string }

// No tablet (sem login): digita o código. Reserva o código, cria o login do tablet com uma senha aleatória que só vive neste pedido
// (quem chama entra com ela e a descarta), conclui a entrada na família. Se algo falha no meio, desfaz.
export async function parearTablet(r: TabletRepo, e: { codigo: unknown }, agora: Date, sufixo: () => string = gerarSufixoDoTablet, senha: () => string = gerarSenhaDoTablet): Promise<ResultadoPareamento> {
  if (!r.aberto()) return CADASTRO_FECHADO
  if (!codigoDoTabletComFormatoValido(e.codigo)) return CODIGO_DO_TABLET_INVALIDO
  const reserva = await r.reservar(hashDoCodigoDoTablet(normalizarCodigoDoTablet(e.codigo)), agora)
  if (!reserva) return CODIGO_DO_TABLET_INVALIDO

  let userId: string | null = null
  try {
    const email = loginDoTablet(sufixo())
    const senhaDoTablet = senha()
    const u = await r.criarLogin(email, senhaDoTablet)
    if ('erro' in u) {
      await r.liberar(reserva.id)
      return { ok: false, erro: 'Não foi possível parear agora. Tente de novo em instantes.' }
    }
    userId = u.userId
    await r.concluir(reserva.id, userId)
    return { ok: true, email, senha: senhaDoTablet }
  } catch (erro) {
    // Não deixa login sem família nem código preso: apaga o login criado e devolve o código para tentar de novo (vale o prazo original).
    if (userId) await r.apagarLogin(userId).catch(() => {})
    await r.liberar(reserva.id).catch(() => {})
    if (erro instanceof Error && erro.message.includes('Tablets demais')) return LIMITE_ATINGIDO
    return { ok: false, erro: 'Não foi possível parear agora. Tente de novo em instantes.' }
  }
}
