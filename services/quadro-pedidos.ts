import type { Aviso } from '@/lib/financas/contas-a-pagar-push'
import type { NovoCompromisso, Membro } from '@/lib/quadro/agenda'
import { avisoNovoPedido, avisoRespostaDoPedido } from '@/lib/quadro/avisos'
import {
  abertoOuConversa, compromissoDoPedido, criaCompromisso, decidirPedido, MAX_PEDIDOS_ABERTOS, recadoParaOFilho, validarNovoPedido, validarPedidoDeAlteracao, validarRespostaDoAdulto,
  type AlvoDoPedido, type NovaAlteracao, type Pedido, type RespostaDeAdulto, type Situacao,
} from '@/lib/quadro/pedidos'
import type { RespostaAcao } from './personalizacao'
import type { Avisar } from './quadro-avisos'
import { semAviso } from './quadro-avisos'
import type { ContextoQuadro } from './quadro-compras'

// Pedidos de permissão: o filho pede, os adultos veem e respondem, e a decisão só chega ao filho quando TODOS os adultos viram.
// Fala com o banco só pela interface PedidosRepo, para testar sem rede. O aviso no celular é opcional e nunca atrapalha.

export type Fechamento = {
  situacao: Exclude<Situacao, 'aberto'>
  recadoResposta: string | null
  // Só quando aprovado: o compromisso que nasce do pedido, com quem criou e quem é convidado (o filho e os outros adultos).
  compromisso: { dados: NovoCompromisso; criadoPor: string; convidados: string[] } | null
}

export interface PedidosRepo {
  contexto(): Promise<ContextoQuadro | null>
  membros(casaId: string): Promise<Membro[]>
  pedido(casaId: string, id: string): Promise<Pedido | null>
  contarAbertosDoFilho(casaId: string, filhoId: string): Promise<number>
  criar(casaId: string, filhoId: string, dados: { titulo: string; dia: string; horaInicio: string | null; local: string | null; recado: string | null; alteracao?: { tipo: NovaAlteracao['tipo']; alvoId: string; alvoTitulo: string } }): Promise<void>
  // O compromisso a que o pedido de alteração se refere e se os pais liberaram o filho a ver os dele (nulo = não existe nesta casa).
  alvoDoFilho(casaId: string, filhoId: string, compromissoId: string): Promise<{ alvo: AlvoDoPedido; liberado: boolean } | null>
  contarAbertosDoAlvo(casaId: string, filhoId: string, alvoId: string): Promise<number>
  registrarVisto(casaId: string, pedidoId: string, userId: string): Promise<void>
  gravarResposta(casaId: string, pedidoId: string, userId: string, decisao: 'pode' | 'nao_pode', recado: string | null): Promise<void>
  vistos(casaId: string, pedidoId: string): Promise<string[]>
  respostas(casaId: string, pedidoId: string): Promise<RespostaDeAdulto[]>
  // Grava a situação (e, se for o caso, cria o compromisso e liga ao pedido). Só vale enquanto o pedido ainda não foi decidido.
  fechar(casaId: string, pedidoId: string, f: Fechamento): Promise<void>
}

const NAO_AUTORIZADO: RespostaAcao = { ok: false, erro: 'Não foi possível confirmar o seu acesso. Entre de novo.' }
const ID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

const nomeDe = (membros: Membro[], id: string) => membros.find((m) => m.userId === id)?.nome ?? null

export async function criarPedido(
  r: PedidosRepo,
  usuarioId: string,
  e: { titulo: unknown; dia: unknown; horaInicio?: unknown; local?: unknown; recado?: unknown },
  hoje: string,
  avisar: Avisar = semAviso,
): Promise<RespostaAcao> {
  const v = validarNovoPedido(e, hoje)
  if (!v.ok) return v
  const ctx = await r.contexto()
  if (!ctx) return NAO_AUTORIZADO
  if (ctx.papel !== 'filho') return { ok: false, erro: 'Só os filhos fazem pedidos. Os adultos já criam o compromisso direto na Agenda.' }
  if ((await r.contarAbertosDoFilho(ctx.casaId, usuarioId)) >= MAX_PEDIDOS_ABERTOS) return { ok: false, erro: 'Você já tem muitos pedidos esperando resposta. Espere os seus pais responderem.' }
  await r.criar(ctx.casaId, usuarioId, v.valor)
  const membros = await r.membros(ctx.casaId)
  await avisar(membros.filter((m) => m.papel === 'adulto').map((m) => m.userId), avisoNovoPedido(nomeDe(membros, usuarioId)) as Aviso)
  return { ok: true }
}

// O filho liberado pede para mudar ou cancelar um compromisso dele. O pedido entra no mesmo fluxo (os adultos veem e respondem),
// mas aprovar NÃO altera o compromisso: os adultos editam ou apagam como sempre (docs/passagem-compromissos-dos-filhos.md).
export async function pedirAlteracao(
  r: PedidosRepo,
  usuarioId: string,
  e: { tipo: unknown; compromissoId: unknown; dia?: unknown; horaInicio?: unknown; local?: unknown; recado?: unknown },
  hoje: string,
  avisar: Avisar = semAviso,
): Promise<RespostaAcao> {
  const ctx = await r.contexto()
  if (!ctx) return NAO_AUTORIZADO
  if (ctx.papel !== 'filho') return { ok: false, erro: 'Só os filhos pedem alteração. Os adultos mudam o compromisso direto na Agenda.' }
  // Id ruim, compromisso de outra casa e compromisso que o filho não pode ver respondem igual: "não encontrado".
  const achado = typeof e.compromissoId === 'string' && ID.test(e.compromissoId) ? await r.alvoDoFilho(ctx.casaId, usuarioId, e.compromissoId) : null
  const v = validarPedidoDeAlteracao(e, achado?.alvo ?? null, usuarioId, achado?.liberado ?? false, hoje)
  if (!v.ok) return v
  if ((await r.contarAbertosDoFilho(ctx.casaId, usuarioId)) >= MAX_PEDIDOS_ABERTOS) return { ok: false, erro: 'Você já tem muitos pedidos esperando resposta. Espere os seus pais responderem.' }
  if ((await r.contarAbertosDoAlvo(ctx.casaId, usuarioId, v.valor.alvoId)) > 0) return { ok: false, erro: 'Você já pediu algo sobre esse compromisso. Espere os seus pais responderem.' }
  const { tipo, alvoId, alvoTitulo, ...dados } = v.valor
  await r.criar(ctx.casaId, usuarioId, { ...dados, alteracao: { tipo, alvoId, alvoTitulo } })
  const membros = await r.membros(ctx.casaId)
  await avisar(membros.filter((m) => m.papel === 'adulto').map((m) => m.userId), avisoNovoPedido(nomeDe(membros, usuarioId)) as Aviso)
  return { ok: true }
}

// Reavalia o pedido com o que já foi visto e respondido. Se a regra já permite, fecha (e avisa o filho).
async function reavaliar(r: PedidosRepo, casaId: string, p: Pedido, quemAgiu: string, membros: Membro[], avisar: Avisar): Promise<void> {
  const adultos = membros.filter((m) => m.papel === 'adulto').map((m) => m.userId)
  const [vistos, respostas] = await Promise.all([r.vistos(casaId, p.id), r.respostas(casaId, p.id)])
  const estado = decidirPedido(adultos, vistos, respostas)
  if (estado.situacao === 'aberto' || estado.situacao === p.situacao) return
  const recadoResposta = recadoParaOFilho(respostas)
  const compromisso = estado.situacao === 'aprovado' && criaCompromisso(p)
    ? { dados: compromissoDoPedido(p), criadoPor: quemAgiu, convidados: [p.filhoId, ...adultos] }
    : null
  await r.fechar(casaId, p.id, { situacao: estado.situacao, recadoResposta, compromisso })
  await avisar([p.filhoId], avisoRespostaDoPedido(estado.situacao))
}

async function pedidoDoAdulto(r: PedidosRepo, id: unknown): Promise<{ ctx: ContextoQuadro; p: Pedido } | RespostaAcao> {
  if (typeof id !== 'string' || !ID.test(id)) return { ok: false, erro: 'Pedido inválido.' }
  const ctx = await r.contexto()
  if (!ctx) return NAO_AUTORIZADO
  if (ctx.papel !== 'adulto') return { ok: false, erro: 'Só os adultos respondem aos pedidos.' }
  const p = await r.pedido(ctx.casaId, id)
  if (!p) return { ok: false, erro: 'Pedido não encontrado.' }
  if (!abertoOuConversa(p.situacao)) return { ok: false, erro: 'Este pedido já foi respondido.' }
  return { ctx, p }
}

const recusado = (x: { ctx: ContextoQuadro; p: Pedido } | RespostaAcao): x is RespostaAcao => 'ok' in x

// O adulto abriu o pedido: conta como visto. Se era o último que faltava e já há resposta, a decisão sai agora.
export async function verPedido(r: PedidosRepo, usuarioId: string, id: unknown, avisar: Avisar = semAviso): Promise<RespostaAcao> {
  const x = await pedidoDoAdulto(r, id)
  if (recusado(x)) return x
  await r.registrarVisto(x.ctx.casaId, x.p.id, usuarioId)
  await reavaliar(r, x.ctx.casaId, x.p, usuarioId, await r.membros(x.ctx.casaId), avisar)
  return { ok: true }
}

// Responder também conta como ver. Enquanto o pedido está em "conversar", cada adulto pode mudar a própria resposta.
export async function responderPedido(r: PedidosRepo, usuarioId: string, e: { pedidoId: unknown; decisao: unknown; recado?: unknown }, avisar: Avisar = semAviso): Promise<RespostaAcao> {
  const v = validarRespostaDoAdulto(e)
  if (!v.ok) return v
  const x = await pedidoDoAdulto(r, e.pedidoId)
  if (recusado(x)) return x
  await r.registrarVisto(x.ctx.casaId, x.p.id, usuarioId)
  await r.gravarResposta(x.ctx.casaId, x.p.id, usuarioId, v.valor.decisao, v.valor.recado)
  await reavaliar(r, x.ctx.casaId, x.p, usuarioId, await r.membros(x.ctx.casaId), avisar)
  return { ok: true }
}
