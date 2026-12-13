import type { ReactNode } from 'react'
import { CabecalhoModulo } from '@/components/CabecalhoModulo'
import { GraficoSaldo } from '@/components/GraficoSaldo'
import { colunasDe } from '@/lib/financas/colunas-saldos'
import type { SaldosDoMes } from '@/lib/financas/saldos'
import type { SecaoMenu } from '@/lib/menu-lev'
import type { SerieSaldo } from '@/lib/financas/serie-saldo'

type Props = {
  rotulo: string
  mes: { atual: string; hoje: string; rota: string; consulta?: string; limite?: string }
  saldos: SaldosDoMes
  serie: SerieSaldo
  // O chip do espaço (Tudo/Meu/Família) na barra: passe `<EspacoNaBarra />`.
  espaco?: ReactNode
  // A linha "Atualizar saldos" do ⋮: passe `<AtualizarSaldosNaBarra />`.
  atualizar?: ReactNode
  // Ações do ⋮ desta tela, no lugar das padrão do módulo.
  acoes?: SecaoMenu[]
}

// O cabeçalho da aba Mês com saldos: a barra limpa e, logo abaixo, um card com o gráfico do saldo das contas e os três números.
export function CabecalhoSaldos({ rotulo, mes, saldos, serie, espaco, atualizar, acoes }: Props) {
  return <CabecalhoModulo rotulo={rotulo} colunas={colunasDe(saldos)} grafico={<GraficoSaldo serie={serie} mes={mes.atual} />} mes={mes} espaco={espaco} atualizar={atualizar} acoes={acoes} />
}
