import type { StatusProjeto } from './tipos'

// Separa os projetos que seguem vivos (planejando, andando) dos encerrados (concluído, cancelado).
// Mantém a ordem recebida dentro de cada grupo.
export function separarProjetos<T extends { projeto: { status: StatusProjeto } }>(lista: readonly T[]): { ativos: T[]; encerrados: T[] } {
  const ativos: T[] = []
  const encerrados: T[] = []
  for (const p of lista) (p.projeto.status === 'concluido' || p.projeto.status === 'cancelado' ? encerrados : ativos).push(p)
  return { ativos, encerrados }
}
