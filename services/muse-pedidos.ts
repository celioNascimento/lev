import {
  acharPedidoIgual,
  expiracaoDoPedido,
  podeCriarPedido,
  podeExcluirPeloMuse,
  validarPedidoDeCriar,
  validarPedidoDeExcluir,
  type PedidoComConteudo,
  type PedidoDeCriar,
} from '@/lib/muse/agenda-pedidos'
import { validarPedidoDeConta, type CategoriasConhecidas, type PedidoDeConta } from '@/lib/muse/conta-pedidos'
import { validarPedidoDeGasto, type PedidoDeGasto } from '@/lib/muse/gasto-pedidos'
import { validarPedidoDePlano, type PedidoDePlano } from '@/lib/muse/plano-pedidos'
import { criadosParaOMuse, pedidoParaOMuse, type PedidoDeAgenda } from '@/lib/muse/respostas'
import { ehUuid } from '@/lib/widget/aparelhos'

// Pedidos do Muse para criar e excluir compromissos (docs/passagem-muse-agenda.md, PR 3).
// A chave do Muse NUNCA grava no Quadro: aqui só nasce um pedido pendente (24 h). Quem cria ou apaga é o dono da chave, no app (PR 4).
// A pessoa, a casa e a chave vêm sempre da chave autenticada, nunca do corpo do pedido.

export type ContextoDoPedido = { chaveId: string; userId: string; casaId: string }

export type NovoPedido = ContextoDoPedido & {
  acao: 'criar' | 'excluir' | 'conta' | 'gasto' | 'plano'
  dados: PedidoDeCriar | null
  compromissoId: string | null
  // Só no pedido de conta (nome vai em `titulo` e o vencimento em `dia`, no banco).
  conta: PedidoDeConta | null
  // Só no pedido de gasto (descrição em `titulo`, data em `dia`, no banco).
  gasto: PedidoDeGasto | null
  // Só no pedido de plano (compromisso com valor previsto).
  plano: PedidoDePlano | null
  expiraEm: string
}
export type CompromissoDoMuse = { id: string; titulo: string; dia: string; horaInicio: string | null }
// Chamado só quando nasce um pedido NOVO (nunca para o pedido igual que já estava pendente). Roda sem esperar e nunca atrapalha a resposta.
export type AoCriarPedido = (pedido: PedidoDeAgenda) => void

export interface PedidosRepo {
  // Pedidos da chave ainda sem decisão e que não venceram.
  pendentesDaChave(chaveId: string, agora: Date): Promise<PedidoDeAgenda[]>
  // Quantos pedidos a chave criou desde o instante dado (de qualquer situação).
  contarDesde(chaveId: string, desde: Date): Promise<number>
  criar(dados: NovoPedido): Promise<PedidoDeAgenda>
  // Só devolve o pedido se for desta chave.
  porId(chaveId: string, id: string): Promise<PedidoDeAgenda | null>
  // Compromissos futuros da casa criados pelo Muse (origem "muse").
  compromissosDoMuse(casaId: string, hoje: string): Promise<CompromissoDoMuse[]>
  // O compromisso da casa (nulo se não existe ou é de outra casa), com a origem.
  // `titulo` só serve para o aviso "o Muse propõe excluir".
  compromissoDaCasa(casaId: string, id: string): Promise<{ origem: string | null; titulo?: string | null } | null>
  // As categorias que o Levia conhece para a casa (grupos e as regras de onde vêm as subcategorias). Só para conferir o pedido de conta.
  categoriasDaCasa(casaId: string): Promise<CategoriasConhecidas>
}

export type ResultadoDoPedido =
  | { ok: true; criado: boolean; pedido: Record<string, unknown> }
  | { ok: false; status: 400 | 404 | 429; erro: 'pedido-invalido' | 'nao-encontrado' | 'limite-de-pedidos'; detalhe?: string }

const UMA_HORA_MS = 60 * 60 * 1000

const conteudo = (p: PedidoDeAgenda): PedidoComConteudo | null => {
  if (p.acao === 'excluir') return p.compromissoId ? { acao: 'excluir', compromissoId: p.compromissoId } : null
  if (p.acao === 'conta') return p.titulo && p.dia && p.valor !== null && p.grupo ? { acao: 'conta', dados: { nome: p.titulo, valor: p.valor, vencimento: p.dia, grupo: p.grupo, sub: p.sub } } : null
  if (p.acao === 'plano') return p.titulo && p.dia && p.valor !== null && p.grupo ? { acao: 'plano', dados: { titulo: p.titulo, dia: p.dia, horaInicio: p.horaInicio, horaFim: p.horaFim, local: p.local, valor: p.valor, grupo: p.grupo } } : null
  if (p.acao === 'gasto') return p.titulo && p.dia && p.valor !== null ? { acao: 'gasto', dados: { descricao: p.titulo, valor: p.valor, data: p.dia, grupo: p.grupo, sub: p.sub, nota: p.nota ?? '' } } : null
  return p.titulo && p.dia ? { acao: 'criar', dados: { titulo: p.titulo, dia: p.dia, horaInicio: p.horaInicio, horaFim: p.horaFim, local: p.local } } : null
}

// Pedido igual já pendente: devolve o que existe. Senão confere os limites e cria.
async function registrar(repo: PedidosRepo, ctx: ContextoDoPedido, novo: PedidoComConteudo, agora: Date, aoCriar?: AoCriarPedido): Promise<ResultadoDoPedido> {
  const pendentes = await repo.pendentesDaChave(ctx.chaveId, agora)
  const existentes = pendentes.flatMap((p) => {
    const c = conteudo(p)
    return c ? [{ ...c, pedido: p }] : []
  })
  const igual = acharPedidoIgual(existentes, novo)
  if (igual) return { ok: true, criado: false, pedido: pedidoParaOMuse(igual.pedido, agora) }

  const limite = podeCriarPedido({ pendentes: pendentes.length, naUltimaHora: await repo.contarDesde(ctx.chaveId, new Date(agora.getTime() - UMA_HORA_MS)) })
  if (!limite.ok) return { ok: false, status: 429, erro: 'limite-de-pedidos', detalhe: limite.erro }

  const criado = await repo.criar({
    ...ctx,
    acao: novo.acao,
    dados: novo.acao === 'criar' ? novo.dados : null,
    compromissoId: novo.acao === 'excluir' ? novo.compromissoId : null,
    conta: novo.acao === 'conta' ? novo.dados : null,
    gasto: novo.acao === 'gasto' ? novo.dados : null,
    plano: novo.acao === 'plano' ? novo.dados : null,
    expiraEm: expiracaoDoPedido(agora).toISOString(),
  })
  try {
    aoCriar?.(criado)
  } catch {
    // O aviso nunca atrapalha: o pedido já está gravado.
  }
  return { ok: true, criado: true, pedido: pedidoParaOMuse(criado, agora) }
}

export async function proporCriarCompromisso(repo: PedidosRepo, ctx: ContextoDoPedido, corpo: unknown, hoje: string, agora: Date, aoCriar?: AoCriarPedido): Promise<ResultadoDoPedido> {
  const v = validarPedidoDeCriar(corpo, hoje)
  if (!v.ok) return { ok: false, status: 400, erro: 'pedido-invalido', detalhe: v.erro }
  return registrar(repo, ctx, { acao: 'criar', dados: v.valor }, agora, aoCriar)
}

// O Muse propõe uma conta a pagar avulsa. O grupo e a sub têm de existir no Levia (nome oficial é gravado); nada vira conta antes de o dono confirmar.
export async function proporContaAPagar(repo: PedidosRepo, ctx: ContextoDoPedido, corpo: unknown, hoje: string, agora: Date, aoCriar?: AoCriarPedido): Promise<ResultadoDoPedido> {
  const v = validarPedidoDeConta(corpo, hoje, await repo.categoriasDaCasa(ctx.casaId))
  if (!v.ok) return { ok: false, status: 400, erro: 'pedido-invalido', detalhe: v.erro }
  return registrar(repo, ctx, { acao: 'conta', dados: v.valor }, agora, aoCriar)
}

// O Muse propõe lançar um gasto manual. A categoria (se vier) tem de existir no Levia; nada vira gasto antes de o dono confirmar.
export async function proporGasto(repo: PedidosRepo, ctx: ContextoDoPedido, corpo: unknown, hoje: string, agora: Date, aoCriar?: AoCriarPedido): Promise<ResultadoDoPedido> {
  const v = validarPedidoDeGasto(corpo, hoje, await repo.categoriasDaCasa(ctx.casaId))
  if (!v.ok) return { ok: false, status: 400, erro: 'pedido-invalido', detalhe: v.erro }
  return registrar(repo, ctx, { acao: 'gasto', dados: v.valor }, agora, aoCriar)
}

// O Muse propõe um plano do casal: compromisso com valor e categoria. A categoria tem de existir no Levia; nada vira compromisso nem custo antes de o dono confirmar.
export async function proporPlano(repo: PedidosRepo, ctx: ContextoDoPedido, corpo: unknown, hoje: string, agora: Date, aoCriar?: AoCriarPedido): Promise<ResultadoDoPedido> {
  const v = validarPedidoDePlano(corpo, hoje, await repo.categoriasDaCasa(ctx.casaId))
  if (!v.ok) return { ok: false, status: 400, erro: 'pedido-invalido', detalhe: v.erro }
  return registrar(repo, ctx, { acao: 'plano', dados: v.valor }, agora, aoCriar)
}

export async function proporExcluirCompromisso(repo: PedidosRepo, ctx: ContextoDoPedido, corpo: unknown, agora: Date, aoCriar?: AoCriarPedido): Promise<ResultadoDoPedido> {
  const v = validarPedidoDeExcluir(corpo)
  if (!v.ok) return { ok: false, status: 400, erro: 'pedido-invalido', detalhe: v.erro }
  // Compromisso de outra casa, que não existe ou foi criado no app: tudo responde igual ("não encontrado"), sem dizer qual é o caso.
  const c = await repo.compromissoDaCasa(ctx.casaId, v.compromissoId)
  if (!c || !podeExcluirPeloMuse(c)) return { ok: false, status: 404, erro: 'nao-encontrado' }
  // O pedido de excluir não guarda o título; ele vai só para o aviso ("Muse propõe excluir: Jantar"), nunca para o banco.
  return registrar(repo, ctx, { acao: 'excluir', compromissoId: v.compromissoId }, agora, aoCriar && ((p) => aoCriar({ ...p, titulo: c.titulo ?? null })))
}

export async function lerSituacaoDoPedido(repo: PedidosRepo, ctx: ContextoDoPedido, id: unknown, agora: Date): Promise<ResultadoDoPedido> {
  if (!ehUuid(id)) return { ok: false, status: 404, erro: 'nao-encontrado' }
  const p = await repo.porId(ctx.chaveId, id.toLowerCase())
  return p ? { ok: true, criado: false, pedido: pedidoParaOMuse(p, agora) } : { ok: false, status: 404, erro: 'nao-encontrado' }
}

export async function listarCriadosPeloMuse(repo: PedidosRepo, ctx: ContextoDoPedido, hoje: string): Promise<Record<string, unknown>[]> {
  return criadosParaOMuse(await repo.compromissosDoMuse(ctx.casaId, hoje))
}
