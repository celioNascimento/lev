import { CabecalhoAzul } from '@/components/CabecalhoAzul'
import { ListaParcelas } from '@/components/ListaParcelas'
import { formatarReais } from '@/lib/financas/formatar'
import { limiteFuturo, type Previsao } from '@/lib/financas/previsao'

type Props = { previsao: Previsao; mes: string; mesAtual: string; rota?: string }

// Cartão num mês futuro: só dá para saber as parcelas que já estão lançadas.
export function PainelCartaoPrevisto({ previsao, mes, mesAtual, rota = '/contas/cartao' }: Props) {
  return (
    <>
      <CabecalhoAzul
        rotulo="Parcelas no cartão neste mês"
        valor={formatarReais(previsao.totalParcelas)}
        detalhes={[{ rotulo: 'Parcelas', valor: String(previsao.parcelas.length) }]}
        voltar={{ href: '/contas/cartao', rotulo: 'Cartões' }}
        mes={{ atual: mes, hoje: mesAtual, rota, limite: limiteFuturo(mesAtual) }}
      />
      <main className="mx-auto -mt-8 flex w-full max-w-2xl flex-col gap-5 px-4">
        <p className="rounded-2xl bg-white px-4 py-3 text-sm text-zinc-600 shadow-sm ring-1 ring-zinc-200">
          É uma previsão: mostra só as parcelas de compras já feitas. Compras novas do mês não aparecem.
        </p>
        <ListaParcelas parcelas={previsao.parcelas} total={previsao.totalParcelas} mes={mes} />
      </main>
    </>
  )
}
