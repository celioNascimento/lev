import { diaLocal } from '@/lib/financas/classificar'
import type { RegraUsuario, TransacaoBruta } from '@/lib/financas/tipos'
import { folhasDoMes, type FolhaDeGasto } from '@/lib/muse/orcamento'

// O gasto do mês só do dia 1 até `ateODia` (inclusive), pela data da compra no fuso da casa. É o que deixa comparar um mês pela metade
// com o mês anterior no mesmo ponto, sem parecer queda falsa. Mesma conta das telas (folhasDoMes), só com o corte por dia.
export function folhasAteODia(transacoes: readonly TransacaoBruta[], mes: string, ateODia: number, regras: RegraUsuario[] = []): FolhaDeGasto[] {
  const limite = `${mes}-${String(ateODia).padStart(2, '0')}`
  return folhasDoMes(
    transacoes.filter((t) => diaLocal(t.data) <= limite),
    mes,
    regras,
  )
}
