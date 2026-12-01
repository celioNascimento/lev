// Quais contas aparecem na lista do card "Contas" da aba Mês. A escolha fica só neste aparelho (localStorage),
// sem tabela nova. Guarda as contas ESCONDIDAS (não as visíveis): conta nova conectada aparece sozinha.
// Esconder só tira da lista: o Total, os saldos do topo e entrou/saiu continuam somando todas as contas.

export const CHAVE_CONTAS_OCULTAS = 'lev-contas-ocultas'

// Qualquer coisa que não seja uma lista de textos vira "nenhuma escondida".
export function lerOcultas(bruto: string | null | undefined): string[] {
  if (!bruto) return []
  try {
    const dado: unknown = JSON.parse(bruto)
    return Array.isArray(dado) ? [...new Set(dado.filter((x): x is string => typeof x === 'string' && x !== ''))] : []
  } catch {
    return []
  }
}

export const serializarOcultas = (ids: string[]): string => JSON.stringify([...new Set(ids)])

// Esconde se estava visível e mostra se estava escondida.
export function alternarOculta(ocultas: string[], id: string): string[] {
  return ocultas.includes(id) ? ocultas.filter((x) => x !== id) : [...ocultas, id]
}

export function visiveis<T extends { id: string }>(contas: T[], ocultas: string[]): T[] {
  return contas.filter((c) => !ocultas.includes(c.id))
}
