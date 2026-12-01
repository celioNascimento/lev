import { CabecalhoModulo } from '@/components/CabecalhoModulo'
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

// O cabeçalho da aba Mês com saldos: a barra limpa e, logo abaixo, um card com o gráfico do saldo das contas e os três números.
export function CabecalhoSaldos({ rotulo, mes, saldos, serie }: Props) {
  return <CabecalhoModulo rotulo={rotulo} colunas={colunasDe(saldos)} grafico={<GraficoSaldo serie={serie} mes={mes.atual} />} mes={mes} />
}
