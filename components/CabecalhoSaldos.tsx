import { CabecalhoAzul } from '@/components/CabecalhoAzul'
import { GraficoSaldo } from '@/components/GraficoSaldo'
import { colunasDe } from '@/lib/financas/colunas-saldos'
import type { SaldosDoMes } from '@/lib/financas/saldos'
import type { SerieSaldo } from '@/lib/financas/serie-saldo'

type Props = {
  rotulo: string
  mes: { atual: string; hoje: string; rota: string; consulta?: string; limite?: string }
  saldos: SaldosDoMes
  serie: SerieSaldo
}

// O topo azul da aba Mês com saldos: o gráfico do saldo das contas e os três números, num topo compacto.
export function CabecalhoSaldos({ rotulo, mes, saldos, serie }: Props) {
  return <CabecalhoAzul rotulo={rotulo} colunas={colunasDe(saldos)} grafico={<GraficoSaldo serie={serie} mes={mes.atual} />} mes={mes} compacto />
}
