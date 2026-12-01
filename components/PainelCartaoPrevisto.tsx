import { CabecalhoModulo } from '@/components/CabecalhoModulo'
import { ListaParcelas } from '@/components/ListaParcelas'
import { formatarReais } from '@/lib/financas/formatar'
import { limiteFuturo, type Previsao } from '@/lib/financas/previsao'

type Props = { previsao: Previsao; mes: string; mesAtual: string; rota?: string }

// Cartão numa fatura futura: o que já foi comprado para ela (compras feitas depois do fechamento da anterior)
// e as parcelas que já estão lançadas. Compras novas ainda não aparecem.
export function PainelCartaoPrevisto({ previsao, mes, mesAtual, rota = '/contas/cartao' }: Props) {
  const { totalReais, totalParcelas, parcelas } = previsao
  return (
    <>
      <CabecalhoModulo
        rotulo="Já comprometido nesta fatura"
        titulo="Fatura prevista"
        mesAbaixo
        colunas={[
          { rotulo: 'Já comprado', valor: formatarReais(totalReais) },
          { rotulo: 'Total', valor: formatarReais(totalReais + totalParcelas) },
          { rotulo: 'Parcelas', valor: formatarReais(totalParcelas) },
        ]}
        voltar={{ href: '/contas/cartao', rotulo: 'Cartões' }}
        mes={{ atual: mes, hoje: mesAtual, rota, limite: limiteFuturo(mesAtual) }}
      />
      <main className="mx-auto mt-4 flex w-full max-w-2xl flex-col gap-5 px-4">
        <p className="rounded-2xl bg-lev-card px-4 py-3 text-sm text-zinc-600 shadow-sm ring-1 ring-zinc-200">
          É uma previsão: soma o que já foi comprado para esta fatura e as parcelas de compras antigas. Compras novas ainda vão entrar.
        </p>
        <ListaParcelas parcelas={parcelas} total={totalParcelas} mes={mes} />
      </main>
    </>
  )
}
