import { ehEmProcessamento } from './categorias'
import { classificar } from './classificar'
import type { RegraUsuario, TransacaoBruta } from './tipos'

// Quantas compras (gastos) cada categoria tem nas movimentações dadas. Serve para avisar o que muda ao apagar.
export function contarComprasPorCategoria(transacoes: TransacaoBruta[], regras: RegraUsuario[]): Map<string, number> {
  const contagem = new Map<string, number>()
  for (const t of transacoes) {
    const c = classificar(t, regras)
    if (c.natureza !== 'gasto' || ehEmProcessamento(c.grupo)) continue
    contagem.set(c.grupo, (contagem.get(c.grupo) ?? 0) + 1)
  }
  return contagem
}

// Quantas entradas cada categoria de renda tem nas movimentações dadas (sem contar "Sem categoria"). Serve para mostrar o uso e avisar o que muda ao apagar.
export function contarEntradasPorCategoria(transacoes: TransacaoBruta[], regras: RegraUsuario[]): Map<string, number> {
  const contagem = new Map<string, number>()
  for (const t of transacoes) {
    const c = classificar(t, regras)
    if (c.natureza !== 'entrada' || c.categoriaRenda === null || ehEmProcessamento(c.categoriaRenda)) continue
    contagem.set(c.categoriaRenda, (contagem.get(c.categoriaRenda) ?? 0) + 1)
  }
  return contagem
}
