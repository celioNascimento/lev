import type { RespostaAcao } from './personalizacao'

// Presente oculto: compra que a própria pessoa escondeu não entra em tag, projeto nem regra "para todas com esse nome", e a divisão
// vale só para ela. A tela já esconde essas opções; aqui o servidor recusa também (quem chama direto não passa por cima).

export const ERRO_COMPRA_OCULTA = 'Compra oculta: mostre-a antes.'

export interface GuardaOcultas {
  // Entre estes ids, os que a PRÓPRIA pessoa escondeu e ainda estão escondidos.
  ocultasEntre(ids: string[]): Promise<string[]>
}

const ID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

// Devolve a recusa, ou null quando nenhuma das compras está oculta. Se não der para conferir, recusa (melhor errar para o lado seguro).
export async function recusarSeOculta(guarda: GuardaOcultas, ids: unknown): Promise<RespostaAcao | null> {
  const lista = (Array.isArray(ids) ? ids : [ids]).filter((x): x is string => typeof x === 'string' && ID.test(x))
  if (lista.length === 0) return null
  try {
    return (await guarda.ocultasEntre([...new Set(lista)])).length > 0 ? { ok: false, erro: ERRO_COMPRA_OCULTA } : null
  } catch {
    return { ok: false, erro: 'Não foi possível conferir a compra agora. Tente de novo.' }
  }
}
