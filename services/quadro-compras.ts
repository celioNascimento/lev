import { MAX_ITENS_ABERTOS, podeMexerNaLista, validarNovoItem, type NovoItemCompra, type PapelQuadro } from '@/lib/quadro/compras'
import type { RespostaAcao } from './personalizacao'

// Lista de compras do Quadro: adicionar, marcar como comprado, apagar e limpar os comprados.
// Fala com o banco só pela interface ComprasRepo, para testar sem rede.

export type ContextoQuadro = { casaId: string; papel: PapelQuadro }

export interface ComprasRepo {
  // A família da pessoa e o papel dela (só responde para membro com segundo fator).
  contexto(): Promise<ContextoQuadro | null>
  contarAbertos(casaId: string): Promise<number>
  inserir(casaId: string, usuarioId: string, item: NovoItemCompra): Promise<void>
  // Sempre limitados à casa: o cliente de serviço ignora o RLS, então a casa entra em toda condição.
  marcar(casaId: string, id: string, comprado: boolean, usuarioId: string): Promise<void>
  apagar(casaId: string, id: string): Promise<void>
  limparComprados(casaId: string): Promise<void>
}

const NAO_AUTORIZADO: RespostaAcao = { ok: false, erro: 'Não foi possível confirmar o seu acesso. Entre de novo.' }
const SO_LEITURA: RespostaAcao = { ok: false, erro: 'Esta tela só mostra a lista. Para mexer, use o seu celular.' }
const ID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

async function pedir(r: ComprasRepo): Promise<ContextoQuadro | RespostaAcao> {
  const ctx = await r.contexto()
  if (!ctx) return NAO_AUTORIZADO
  if (!podeMexerNaLista(ctx.papel)) return SO_LEITURA
  return ctx
}

const recusado = (c: ContextoQuadro | RespostaAcao): c is RespostaAcao => 'ok' in c

export async function adicionarCompra(r: ComprasRepo, usuarioId: string, e: { nome: unknown; loja?: unknown; quantidade?: unknown }): Promise<RespostaAcao> {
  const v = validarNovoItem(e)
  if (!v.ok) return v
  const ctx = await pedir(r)
  if (recusado(ctx)) return ctx
  if ((await r.contarAbertos(ctx.casaId)) >= MAX_ITENS_ABERTOS) return { ok: false, erro: 'A lista está cheia. Marque ou apague alguns itens antes de somar outros.' }
  await r.inserir(ctx.casaId, usuarioId, v.valor)
  return { ok: true }
}

export async function marcarCompra(r: ComprasRepo, usuarioId: string, e: { id: unknown; comprado: unknown }): Promise<RespostaAcao> {
  if (typeof e.id !== 'string' || !ID.test(e.id) || typeof e.comprado !== 'boolean') return { ok: false, erro: 'Pedido inválido.' }
  const ctx = await pedir(r)
  if (recusado(ctx)) return ctx
  await r.marcar(ctx.casaId, e.id, e.comprado, usuarioId)
  return { ok: true }
}

export async function apagarCompra(r: ComprasRepo, id: unknown): Promise<RespostaAcao> {
  if (typeof id !== 'string' || !ID.test(id)) return { ok: false, erro: 'Pedido inválido.' }
  const ctx = await pedir(r)
  if (recusado(ctx)) return ctx
  await r.apagar(ctx.casaId, id)
  return { ok: true }
}

export async function limparCompras(r: ComprasRepo): Promise<RespostaAcao> {
  const ctx = await pedir(r)
  if (recusado(ctx)) return ctx
  await r.limparComprados(ctx.casaId)
  return { ok: true }
}
