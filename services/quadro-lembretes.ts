import type { Membro } from '@/lib/quadro/agenda'
import {
  MAX_LEMBRETES_ABERTOS, podeApagarLembrete, podeCriarLembrete, podeEditarLembrete, podeMarcarLembrete, podeSerDaFamilia, podeVerLembrete, proximaVez, validarNovoLembrete,
  type Lembrete, type NovoLembrete,
} from '@/lib/quadro/lembretes'
import { avisoNovoLembrete } from '@/lib/quadro/avisos'
import type { RespostaAcao } from './personalizacao'
import type { ContextoQuadro } from './quadro-compras'
import { semAviso, type Avisar } from './quadro-avisos'

// Lembretes do Quadro: criar, editar, marcar como feito (ou desfazer) e apagar. Lembrete que repete, ao ser marcado, vai para a vez seguinte;
// o que não repete fica "feito". Fala com o banco só pela interface LembretesRepo, para testar sem rede.

export interface LembretesRepo {
  contexto(): Promise<ContextoQuadro | null>
  membros(casaId: string): Promise<Membro[]>
  // Sempre presas à casa: o cliente de serviço ignora o RLS, então a casa entra em toda condição.
  lembrete(casaId: string, id: string): Promise<Lembrete | null>
  contarAbertos(casaId: string): Promise<number>
  criar(casaId: string, criadoPor: string, responsavelId: string, dados: NovoLembrete): Promise<void>
  // Troca os dados (e passa a contar as repetições a partir do novo dia). Só vale se ainda não foi feito. Devolve se gravou.
  atualizar(casaId: string, id: string, dados: NovoLembrete & { responsavelId: string }): Promise<boolean>
  // Lembrete que não repete: grava feito_em. Só vale se ainda não foi feito.
  concluir(casaId: string, id: string, quando: string): Promise<boolean>
  // Lembrete que repete: empurra para a vez seguinte. Só vale se ainda está no dia visto (dois toques seguidos não pulam duas vezes).
  avancar(casaId: string, id: string, diaAtual: string, proximoDia: string): Promise<boolean>
  desfazer(casaId: string, id: string): Promise<boolean>
  apagar(casaId: string, id: string): Promise<void>
}

const NAO_AUTORIZADO: RespostaAcao = { ok: false, erro: 'Não foi possível confirmar o seu acesso. Entre de novo.' }
const SO_LEITURA: RespostaAcao = { ok: false, erro: 'Esta tela só mostra os lembretes. Para mexer, use o seu celular.' }
const ID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

type Dados = { titulo: unknown; dia: unknown; hora?: unknown; repete?: unknown; daFamilia?: unknown; responsavelId: unknown }

// Confere os dados e quem pode ficar com o lembrete. Devolve o texto limpo e o responsável, ou a recusa.
async function conferir(r: LembretesRepo, ctx: ContextoQuadro, usuarioId: string, e: Dados, hojeDoPrazo: string): Promise<{ valor: NovoLembrete; responsavel: Membro } | RespostaAcao> {
  const v = validarNovoLembrete(e, hojeDoPrazo)
  if (!v.ok) return v
  if (typeof e.responsavelId !== 'string' || !ID.test(e.responsavelId)) return { ok: false, erro: 'Escolha para quem é o lembrete.' }
  if (!podeCriarLembrete(ctx.papel, usuarioId, e.responsavelId)) return { ok: false, erro: 'Você só pode criar lembretes para você mesmo. Peça a um adulto para criar os outros.' }
  if (v.valor.daFamilia && !podeSerDaFamilia(ctx.papel)) return { ok: false, erro: 'Só os adultos criam lembretes da família.' }
  const responsavel = (await r.membros(ctx.casaId)).find((m) => m.userId === e.responsavelId)
  if (!responsavel || responsavel.papel === 'quadro') return { ok: false, erro: 'Essa pessoa não faz parte da família.' }
  return { valor: v.valor, responsavel }
}

const recusa = <T extends object>(x: T | RespostaAcao): x is RespostaAcao => 'ok' in x

// Quem recebeu o lembrete de outra pessoa é avisado na hora (chave "Casa e família"). Por padrão ninguém é avisado.
export async function criarLembrete(r: LembretesRepo, usuarioId: string, e: Dados, hoje: string, avisar: Avisar = semAviso): Promise<RespostaAcao> {
  // Valida o texto antes de falar com o banco (barato); quem pode e para quem, depois do contexto.
  const antes = validarNovoLembrete(e, hoje)
  if (!antes.ok) return antes
  const ctx = await r.contexto()
  if (!ctx) return NAO_AUTORIZADO
  if (ctx.papel === 'quadro') return SO_LEITURA
  const c = await conferir(r, ctx, usuarioId, e, hoje)
  if (recusa(c)) return c
  if ((await r.contarAbertos(ctx.casaId)) >= MAX_LEMBRETES_ABERTOS) return { ok: false, erro: 'Há lembretes demais esperando. Marque ou apague alguns antes de somar outros.' }
  await r.criar(ctx.casaId, usuarioId, c.responsavel.userId, c.valor)
  if (c.responsavel.userId !== usuarioId) await avisar([c.responsavel.userId], avisoNovoLembrete(c.valor))
  return { ok: true }
}

async function lembreteDaCasa(r: LembretesRepo, usuarioId: string, id: unknown): Promise<{ ctx: ContextoQuadro; l: Lembrete } | RespostaAcao> {
  if (typeof id !== 'string' || !ID.test(id)) return { ok: false, erro: 'Pedido inválido.' }
  const ctx = await r.contexto()
  if (!ctx) return NAO_AUTORIZADO
  if (ctx.papel === 'quadro') return SO_LEITURA
  const l = await r.lembrete(ctx.casaId, id)
  // O cliente de serviço ignora o RLS: o lembrete pessoal de outra pessoa é tratado como se não existisse.
  if (!l || !podeVerLembrete(l, usuarioId)) return { ok: false, erro: 'Lembrete não encontrado.' }
  return { ctx, l }
}

// O prazo só precisa estar no futuro se foi mudado: um lembrete atrasado pode ter só o título corrigido.
export async function editarLembrete(r: LembretesRepo, usuarioId: string, e: Dados & { id: unknown }, hoje: string, avisar: Avisar = semAviso): Promise<RespostaAcao> {
  const x = await lembreteDaCasa(r, usuarioId, e.id)
  if (recusa(x)) return x
  const { ctx, l } = x
  if (!podeEditarLembrete(l, ctx.papel, usuarioId)) return { ok: false, erro: 'Só quem criou o lembrete, ou um adulto (nos da família), pode editar.' }
  const c = await conferir(r, ctx, usuarioId, e, e.dia === l.dia ? '0000-01-01' : hoje)
  if (recusa(c)) return c
  if (!(await r.atualizar(ctx.casaId, l.id, { ...c.valor, responsavelId: c.responsavel.userId }))) return { ok: false, erro: 'Este lembrete já foi feito e não pode mais ser editado.' }
  // Só avisa quando o lembrete passou para OUTRA pessoa (e não foi a própria pessoa que mexeu).
  if (c.responsavel.userId !== l.responsavelId && c.responsavel.userId !== usuarioId) await avisar([c.responsavel.userId], avisoNovoLembrete(c.valor))
  return { ok: true }
}

// Quem recebeu o lembrete marca como feito. Se repete, ele já passa para a vez seguinte.
export async function marcarLembrete(r: LembretesRepo, usuarioId: string, id: unknown, hoje: string, agora: string = new Date().toISOString()): Promise<RespostaAcao> {
  const x = await lembreteDaCasa(r, usuarioId, id)
  if (recusa(x)) return x
  const { ctx, l } = x
  if (!podeMarcarLembrete(l, ctx.papel, usuarioId)) return { ok: false, erro: 'Só quem recebeu o lembrete marca como feito.' }
  if (l.feitoEm) return { ok: true }
  const proximo = proximaVez(l, hoje)
  if (proximo) await r.avancar(ctx.casaId, l.id, l.dia, proximo)
  else await r.concluir(ctx.casaId, l.id, agora)
  return { ok: true }
}

// Só lembrete que não repete volta atrás (o que repete já foi para a vez seguinte).
export async function desfazerLembrete(r: LembretesRepo, usuarioId: string, id: unknown): Promise<RespostaAcao> {
  const x = await lembreteDaCasa(r, usuarioId, id)
  if (recusa(x)) return x
  const { ctx, l } = x
  if (!podeMarcarLembrete(l, ctx.papel, usuarioId)) return { ok: false, erro: 'Só quem recebeu o lembrete pode desfazer.' }
  if (!l.feitoEm) return { ok: true }
  await r.desfazer(ctx.casaId, l.id)
  return { ok: true }
}

export async function apagarLembrete(r: LembretesRepo, usuarioId: string, id: unknown): Promise<RespostaAcao> {
  const x = await lembreteDaCasa(r, usuarioId, id)
  if (recusa(x)) return x
  const { ctx, l } = x
  if (!podeApagarLembrete(l, ctx.papel, usuarioId)) return { ok: false, erro: 'Só quem criou o lembrete, ou um adulto (nos da família), pode apagar.' }
  await r.apagar(ctx.casaId, l.id)
  return { ok: true }
}
