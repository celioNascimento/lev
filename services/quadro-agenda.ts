import { convidaveis, MAX_RECADO, podeCriarCompromisso, RESPOSTAS, validarNovoCompromisso, type Membro, type NovoCompromisso, type Resposta } from '@/lib/quadro/agenda'
import type { RespostaAcao } from './personalizacao'
import type { ContextoQuadro } from './quadro-compras'

// Agenda do Quadro: criar compromisso com convites, responder o convite e apagar.
// Fala com o banco só pela interface AgendaRepo, para testar sem rede.

export interface AgendaRepo {
  // A família da pessoa e o papel dela (só responde para membro com segundo fator).
  contexto(): Promise<ContextoQuadro | null>
  // Quem divide a família, com nome e papel.
  membros(casaId: string): Promise<Membro[]>
  // Cria o compromisso e os convites juntos; se os convites falham, o compromisso não fica.
  criar(casaId: string, usuarioId: string, c: NovoCompromisso, convidados: string[]): Promise<void>
  // Grava a resposta no convite da própria pessoa. Falso = ela não foi convidada (ou o compromisso não é da casa dela).
  responder(casaId: string, compromissoId: string, usuarioId: string, resposta: Resposta, recado: string | null): Promise<boolean>
  compromissoDaCasa(casaId: string, id: string): Promise<boolean>
  apagar(casaId: string, id: string): Promise<void>
}

const NAO_AUTORIZADO: RespostaAcao = { ok: false, erro: 'Não foi possível confirmar o seu acesso. Entre de novo.' }
const ID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

export async function criarCompromisso(
  r: AgendaRepo,
  usuarioId: string,
  e: Parameters<typeof validarNovoCompromisso>[0] & { convidados?: unknown },
): Promise<RespostaAcao> {
  const v = validarNovoCompromisso(e)
  if (!v.ok) return v
  const ctx = await r.contexto()
  if (!ctx) return NAO_AUTORIZADO
  if (!podeCriarCompromisso(ctx.papel)) return { ok: false, erro: 'Só os adultos criam compromissos. Para pedir um, use "Pedir permissão".' }

  const possiveis = convidaveis(await r.membros(ctx.casaId), v.valor.soAdultos)
  let convidados: string[]
  if (v.valor.paraTodos) {
    convidados = possiveis.map((m) => m.userId)
  } else {
    const pedidos = Array.isArray(e.convidados) ? e.convidados.filter((x): x is string => typeof x === 'string') : []
    const ids = new Set(possiveis.map((m) => m.userId))
    if (pedidos.some((p) => !ids.has(p))) {
      return { ok: false, erro: v.valor.soAdultos ? 'Compromisso só para adultos não pode convidar filhos.' : 'Alguém da lista não faz parte da família.' }
    }
    convidados = [...new Set(pedidos)]
    if (!convidados.some((c) => c !== usuarioId)) return { ok: false, erro: 'Escolha quem vai ser convidado.' }
  }
  // Quem criou também responde (decidido pelo Célio em 08/12): entra na lista como qualquer convidado, em primeiro lugar.
  await r.criar(ctx.casaId, usuarioId, v.valor, [usuarioId, ...convidados.filter((c) => c !== usuarioId)])
  return { ok: true }
}

export async function responderConvite(r: AgendaRepo, usuarioId: string, e: { compromissoId: unknown; resposta: unknown; recado?: unknown }): Promise<RespostaAcao> {
  if (typeof e.compromissoId !== 'string' || !ID.test(e.compromissoId)) return { ok: false, erro: 'Pedido inválido.' }
  const resposta = RESPOSTAS.find((x) => x.id === e.resposta)?.id
  if (!resposta) return { ok: false, erro: 'Escolha Vou, Talvez ou Não vou.' }
  const recado = typeof e.recado === 'string' ? e.recado.trim().replace(/\s+/g, ' ') : ''
  if (recado.length > MAX_RECADO) return { ok: false, erro: `O recado pode ter até ${MAX_RECADO} letras.` }
  const ctx = await r.contexto()
  if (!ctx) return NAO_AUTORIZADO
  if (ctx.papel === 'quadro') return { ok: false, erro: 'Esta tela só mostra a agenda. Para responder, use o seu celular.' }
  const gravou = await r.responder(ctx.casaId, e.compromissoId, usuarioId, resposta, recado || null)
  return gravou ? { ok: true } : { ok: false, erro: 'Você não foi convidado para este compromisso.' }
}

export async function apagarCompromisso(r: AgendaRepo, id: unknown): Promise<RespostaAcao> {
  if (typeof id !== 'string' || !ID.test(id)) return { ok: false, erro: 'Pedido inválido.' }
  const ctx = await r.contexto()
  if (!ctx) return NAO_AUTORIZADO
  if (!podeCriarCompromisso(ctx.papel)) return { ok: false, erro: 'Só os adultos apagam compromissos.' }
  if (!(await r.compromissoDaCasa(ctx.casaId, id))) return { ok: false, erro: 'Compromisso não encontrado.' }
  await r.apagar(ctx.casaId, id)
  return { ok: true }
}
