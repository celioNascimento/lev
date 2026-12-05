import { CADASTRO_FECHADO } from '@/lib/familia/chave'
import { gerarCodigo, hashDoCodigo } from '@/lib/familia/codigo'
import { ERRO_CONVITE_SEM_MARCAR, marcouAceite } from '@/lib/legal/aceite'
import { codigoComFormatoValido, estadoDoConvite, MAX_CONVITES_ATIVOS, prazoDoConvite, validarAceite, validarNomeDoConvidado, type Convite, type EstadoDoConvite } from '@/lib/familia/convite'
import type { RespostaAcao } from './personalizacao'
import type { ContextoGestao } from './familia-gestao'

// Convite de adulto de uso único: criar (adulto autorizado), cancelar, listar e aceitar (a pessoa convidada, sem conta ainda).
// O código só existe no link; o banco guarda o hash. Fala com o banco só pela interface ConviteRepo.

export type PrazoReservado = { id: string; casaId: string; nome: string }
export type ResultadoUsuario = { userId: string } | { erro: 'email_em_uso' | 'senha_fraca' | 'falha' }

export interface ConviteRepo {
  aberto(): boolean
  contexto(): Promise<ContextoGestao | null>
  contarAtivos(casaId: string, agora: Date): Promise<number>
  criar(casaId: string, ator: string, hash: string, nome: string, expiraEm: Date): Promise<void>
  listar(casaId: string): Promise<Convite[]>
  // Só vale se ainda não foi usado nem cancelado. Devolve se cancelou.
  revogar(casaId: string, ator: string, id: string): Promise<boolean>
  // Parte pública (chave de serviço, sem login).
  consultar(hash: string): Promise<{ id: string; casaId: string; nome: string; expiraEm: string; usadoEm: string | null; revogadoEm: string | null } | null>
  // Reserva o convite de forma atômica: só um aceite consegue. Devolve nulo se já foi usado, cancelado ou venceu.
  reservar(hash: string, agora: Date): Promise<PrazoReservado | null>
  liberar(id: string): Promise<void>
  criarUsuario(email: string, senha: string): Promise<ResultadoUsuario>
  apagarUsuario(userId: string): Promise<void>
  // Prova do aceite dos Termos e da Política (a marca na conta já nasce com o login). Falhou = o aceite desfaz o login.
  registrarAceite(userId: string): Promise<void>
  concluir(conviteId: string, userId: string, nome: string): Promise<void>
}

const NAO_AUTORIZADO: RespostaAcao = { ok: false, erro: 'Não foi possível confirmar o seu acesso. Entre de novo.' }
const SEM_PERMISSAO: RespostaAcao = { ok: false, erro: 'Só um adulto autorizado a gerir a família pode fazer isso.' }
const ID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
export const CONVITE_INVALIDO = { ok: false as const, erro: 'Este convite não vale mais. Peça um novo a quem convidou você.' }

type Autorizado = { ok: true; ctx: ContextoGestao }
async function autorizar(r: ConviteRepo): Promise<Autorizado | RespostaAcao> {
  if (!r.aberto()) return CADASTRO_FECHADO
  const ctx = await r.contexto()
  if (!ctx) return NAO_AUTORIZADO
  if (ctx.papel !== 'adulto' || !ctx.podeGerir) return SEM_PERMISSAO
  return { ok: true, ctx }
}
const naoAutorizado = (a: Autorizado | RespostaAcao): a is RespostaAcao => !('ctx' in a)

export type RespostaCriarConvite = { ok: true; codigo: string; expiraEm: string } | { ok: false; erro: string }

export async function criarConvite(r: ConviteRepo, usuarioId: string, e: { nome: unknown }, agora: Date, gerar: () => string = gerarCodigo): Promise<RespostaCriarConvite> {
  const nome = validarNomeDoConvidado(e.nome)
  if (!nome.ok) return nome
  const a = await autorizar(r)
  if (naoAutorizado(a)) return a as RespostaCriarConvite
  if ((await r.contarAtivos(a.ctx.casaId, agora)) >= MAX_CONVITES_ATIVOS) return { ok: false, erro: 'Há convites demais esperando. Cancele alguns antes de criar outro.' }
  const codigo = gerar()
  const expiraEm = prazoDoConvite(agora)
  await r.criar(a.ctx.casaId, usuarioId, hashDoCodigo(codigo), nome.valor, expiraEm)
  return { ok: true, codigo, expiraEm: expiraEm.toISOString() }
}

export async function cancelarConvite(r: ConviteRepo, usuarioId: string, id: unknown): Promise<RespostaAcao> {
  const a = await autorizar(r)
  if (naoAutorizado(a)) return a
  if (typeof id !== 'string' || !ID.test(id)) return { ok: false, erro: 'Escolha um convite.' }
  const feito = await r.revogar(a.ctx.casaId, usuarioId, id)
  return feito ? { ok: true } : { ok: false, erro: 'Esse convite já foi usado ou cancelado.' }
}

// Para a tela de gestão: os convites que ainda valem (os usados e vencidos já aparecem no registro).
export async function lerConvitesAtivos(r: ConviteRepo, agora: Date): Promise<Convite[] | null> {
  if (!r.aberto()) return null
  const ctx = await r.contexto()
  if (!ctx || ctx.papel !== 'adulto' || !ctx.podeGerir) return null
  return (await r.listar(ctx.casaId)).filter((c) => estadoDoConvite(c, agora) === 'ativo')
}

// Para a página do convite: diz se o código vale e para quem é (sem consumir).
export async function consultarConvite(r: ConviteRepo, codigo: unknown, agora: Date): Promise<{ nome: string } | null> {
  if (!r.aberto() || !codigoComFormatoValido(codigo)) return null
  const c = await r.consultar(hashDoCodigo(String(codigo)))
  if (!c) return null
  const estado: EstadoDoConvite = estadoDoConvite(c, agora)
  return estado === 'ativo' ? { nome: c.nome } : null
}

// A pessoa convidada escolhe a senha. Reserva o convite, cria o login, conclui a entrada na família. Se algo falha no meio, desfaz.
export async function aceitarConvite(r: ConviteRepo, e: { codigo: unknown; nome: unknown; email: unknown; senha: unknown; confirmacao: unknown; aceite?: unknown }, agora: Date): Promise<{ ok: true; email: string } | { ok: false; erro: string }> {
  if (!r.aberto()) return CADASTRO_FECHADO
  if (!codigoComFormatoValido(e.codigo)) return CONVITE_INVALIDO
  const dados = validarAceite(e)
  if (!dados.ok) return dados
  if (!marcouAceite(e.aceite)) return { ok: false, erro: ERRO_CONVITE_SEM_MARCAR }
  const reserva = await r.reservar(hashDoCodigo(String(e.codigo)), agora)
  if (!reserva) return CONVITE_INVALIDO

  let userId: string | null = null
  try {
    const u = await r.criarUsuario(dados.valor.email, dados.valor.senha)
    if ('erro' in u) {
      await r.liberar(reserva.id)
      if (u.erro === 'email_em_uso') return { ok: false, erro: 'Já existe uma conta com esse e-mail. Use outro e-mail ou peça ajuda a quem convidou.' }
      if (u.erro === 'senha_fraca') return { ok: false, erro: 'Essa senha é fraca demais. Use uma mais longa, misturando letras e números.' }
      return { ok: false, erro: 'Não foi possível criar a conta agora. Tente de novo em instantes.' }
    }
    userId = u.userId
    await r.registrarAceite(userId)
    await r.concluir(reserva.id, userId, dados.valor.nome)
    return { ok: true, email: dados.valor.email }
  } catch {
    // Não deixa conta sem família nem convite preso: apaga o login criado e devolve o convite para tentar de novo.
    if (userId) await r.apagarUsuario(userId).catch(() => {})
    await r.liberar(reserva.id).catch(() => {})
    return { ok: false, erro: 'Não foi possível concluir agora. Tente de novo em instantes.' }
  }
}
