import { classificar } from './classificar'
import type { RegraUsuario, TransacaoBruta } from './tipos'

// Quantas compras (gastos) cada categoria tem nas movimentações dadas. Serve para avisar o que muda ao apagar.
export function contarComprasPorCategoria(transacoes: TransacaoBruta[], regras: RegraUsuario[]): Map<string, number> {
  const contagem = new Map<string, number>()
  for (const t of transacoes) {
    const c = classificar(t, regras)
    if (c.natureza !== 'gasto') continue
    contagem.set(c.grupo, (contagem.get(c.grupo) ?? 0) + 1)
  }
  return contagem
}
