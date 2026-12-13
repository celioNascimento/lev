import { acharCategoria } from '@/lib/muse/orcamento'
import { podeVerCusto, validarCusto } from '@/lib/quadro/custo'
import type { RespostaAcao } from './personalizacao'
import type { ContextoQuadro } from './quadro-compras'

// Custo previsto do compromisso (docs/passagem-muse-orcamento.md, PR 3): guardar, trocar e tirar. Só adulto.
// Fala com o banco só pela interface CustosRepo, para testar sem rede.

export interface CustosRepo {
  // A família da pessoa e o papel dela (só responde para membro com segundo fator).
  contexto(): Promise<ContextoQuadro | null>
  // Os nomes de categoria que o Levia conhece (grupos de gasto e os criados pela casa).
  categorias(): Promise<string[]>
  // O compromisso é da casa? (o cliente de serviço ignora o RLS, então a casa entra em toda condição)
  compromissoDaCasa(casaId: string, id: string): Promise<boolean>
  gravar(casaId: string, compromissoId: string, valor: number, categoria: string): Promise<void>
  remover(casaId: string, compromissoId: string): Promise<void>
}

const NAO_AUTORIZADO: RespostaAcao = { ok: false, erro: 'Não foi possível confirmar o seu acesso. Entre de novo.' }
const ID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

export async function salvarCusto(r: CustosRepo, e: { compromissoId: unknown; valor?: unknown; categoria?: unknown }): Promise<RespostaAcao> {
  if (typeof e.compromissoId !== 'string' || !ID.test(e.compromissoId)) return { ok: false, erro: 'Compromisso não encontrado.' }
  const v = validarCusto(e)
  if (!v.ok) return v
  const ctx = await r.contexto()
  if (!ctx) return NAO_AUTORIZADO
  if (!podeVerCusto(ctx.papel)) return { ok: false, erro: 'Só os adultos mexem no custo dos compromissos.' }
  if (!(await r.compromissoDaCasa(ctx.casaId, e.compromissoId))) return { ok: false, erro: 'Compromisso não encontrado.' }

  if (v.valor === null) {
    await r.remover(ctx.casaId, e.compromissoId)
    return { ok: true }
  }
  // Guarda o nome oficial (sem diferença de maiúsculas e acentos); nome que o Levia não conhece é provável erro de digitação.
  const oficial = acharCategoria(v.valor.categoria, await r.categorias())
  if (!oficial) return { ok: false, erro: 'Escolha uma categoria da lista.' }
  await r.gravar(ctx.casaId, e.compromissoId, v.valor.valor, oficial)
  return { ok: true }
}
