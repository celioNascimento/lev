'use client'

import { CabecalhoAzul } from '@/components/CabecalhoAzul'
import { EscolhaInvestimentos } from '@/components/EscolhaInvestimentos'
import { GraficoSaldo } from '@/components/GraficoSaldo'
import { useInvestimentosNoSaldo } from '@/hooks/useInvestimentosNoSaldo'
import { colunasDe } from '@/lib/financas/colunas-saldos'
import { rotuloMes } from '@/lib/financas/periodo'
import { primeiroMesComInvestimentos } from '@/lib/financas/saldo-com-investimentos'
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

// "dezembro", ou "janeiro de 2027" quando o ano é diferente do mês que está na tela.
function nomeDoMes(mes: string, naTela: string): string {
  const [nome, ano] = rotuloMes(mes).split(' de ')
  return ano === naTela.slice(0, 4) ? nome : `${nome} de ${ano}`
}

// O topo azul da aba Mês com saldos: o botão "Só contas / Com investimentos" no canto, o gráfico e os três números, todos da mesma versão.
export function CabecalhoSaldos({ rotulo, mes, soContas, comInvestimentos = null, historicoDesde = null }: Props) {
  const { ligado, escolher } = useInvestimentosNoSaldo(comInvestimentos !== null)
  const versao = ligado && comInvestimentos ? comInvestimentos : soContas
  const primeiroMes = primeiroMesComInvestimentos(historicoDesde)
  const nota = comInvestimentos ? undefined : primeiroMes ? `Com investimentos a partir de ${nomeDoMes(primeiroMes, mes.atual)}` : 'Sem histórico dos investimentos ainda'

  return (
    <CabecalhoAzul
      rotulo={rotulo}
      colunas={colunasDe(versao.saldos)}
      grafico={
        <>
          <div className="mb-2 flex justify-end">
            <EscolhaInvestimentos ligado={ligado} disponivel={comInvestimentos !== null} onEscolher={escolher} />
          </div>
          <GraficoSaldo serie={versao.serie} mes={mes.atual} rotulo={ligado ? 'Saldo das contas e investimentos' : undefined} nota={nota} />
        </>
      }
      mes={mes}
    />
  )
}
