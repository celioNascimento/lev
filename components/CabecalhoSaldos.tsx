'use client'

import { CabecalhoAzul } from '@/components/CabecalhoAzul'
import { EscolhaInvestimentos } from '@/components/EscolhaInvestimentos'
import { GraficoSaldo } from '@/components/GraficoSaldo'
import { useInvestimentosNoSaldo } from '@/hooks/useInvestimentosNoSaldo'
import { colunasDe } from '@/lib/financas/colunas-saldos'
import { diaMes } from '@/lib/financas/fatura'
import type { SaldosDoMes } from '@/lib/financas/saldos'
import type { SerieSaldo } from '@/lib/financas/serie-saldo'

type Versao = { saldos: SaldosDoMes; serie: SerieSaldo }

type Props = {
  rotulo: string
  mes: { atual: string; hoje: string; rota: string; consulta?: string; limite?: string }
  // O saldo só das contas e, quando há histórico dos investimentos no mês, o mesmo somado a eles. Os dois vêm prontos do servidor.
  soContas: Versao
  comInvestimentos?: Versao | null
  // Dia (AAAA-MM-DD) do primeiro retrato dos investimentos, para o aviso de quando não há histórico no mês.
  historicoDesde?: string | null
}

// O topo azul da aba Mês com saldos: o gráfico, o botão "Só contas / Com investimentos" e os três números, todos da mesma versão.
export function CabecalhoSaldos({ rotulo, mes, soContas, comInvestimentos = null, historicoDesde = null }: Props) {
  const { ligado, escolher } = useInvestimentosNoSaldo(comInvestimentos !== null)
  const versao = ligado && comInvestimentos ? comInvestimentos : soContas
  const aviso = comInvestimentos
    ? undefined
    : historicoDesde
      ? `Sem histórico dos investimentos neste mês (começa em ${diaMes(historicoDesde)}).`
      : 'Ainda não há histórico dos investimentos.'

  return (
    <CabecalhoAzul
      rotulo={rotulo}
      colunas={colunasDe(versao.saldos)}
      grafico={
        <>
          <GraficoSaldo serie={versao.serie} mes={mes.atual} rotulo={ligado ? 'Saldo das contas e investimentos' : undefined} />
          <EscolhaInvestimentos ligado={ligado} disponivel={comInvestimentos !== null} aviso={aviso} onEscolher={escolher} />
        </>
      }
      mes={mes}
    />
  )
}
