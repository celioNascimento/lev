import { CabecalhoModulo } from '@/components/CabecalhoModulo'
import { FormContaManual, type ContaManual } from '@/components/FormContaManual'
import { FormLancamento, type ContaParaLancar } from '@/components/FormLancamento'
import { ListaLancamentos } from '@/components/ListaLancamentos'
import type { DadosDaSaida } from '@/lib/financas/contas-a-pagar-da-saida'
import type { LancamentoManual } from '@/services/financas-repo'

type Props = { contasParaLancar: ContaParaLancar[]; contasManuais: ContaManual[]; lancamentos: LancamentoManual[]; grupos: string[]; hoje: string; contaDaSaida?: DadosDaSaida }

const cartao = 'rounded-2xl bg-lev-card p-5 shadow-sm ring-1 ring-zinc-200'

export function PainelLancamento({ contasParaLancar, contasManuais, lancamentos, grupos, hoje, contaDaSaida }: Props) {
  return (
    <>
      <CabecalhoModulo rotulo="Lançar à mão" voltar={{ href: '/contas', rotulo: 'Mês' }} />
      <main className="mx-auto mt-4 flex w-full max-w-2xl flex-col gap-4 px-5">
        <section aria-label="Novo lançamento" className={cartao}>
          <h2 className="mb-1 text-xl font-medium text-zinc-900">Novo lançamento</h2>
          <p className="mb-4 text-base text-zinc-600">Para gastos em dinheiro ou algo que o banco não enviou.</p>
          <FormLancamento contas={contasParaLancar} grupos={grupos} hoje={hoje} />
        </section>

        <section aria-label="Contas em dinheiro" className={cartao}>
          <h2 className="text-xl font-medium text-zinc-900">Contas em dinheiro</h2>
          <p className="mt-1 text-base text-zinc-600">Crie uma conta como Dinheiro ou Carteira para lançar nela.</p>
          <div className="mt-2">
            <FormContaManual contas={contasManuais} />
          </div>
        </section>

        <section aria-label="Lançados à mão" className={cartao}>
          <h2 className="mb-2 text-xl font-medium text-zinc-900">Lançados à mão</h2>
          <ListaLancamentos lancamentos={lancamentos} contas={contasParaLancar} grupos={grupos} hoje={hoje} contaDaSaida={contaDaSaida} />
        </section>
      </main>
    </>
  )
}
