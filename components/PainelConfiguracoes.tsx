import Link from 'next/link'
import { CabecalhoAzul } from '@/components/CabecalhoAzul'
import { FormApelidosBanco, type BancoParaNomear } from '@/components/FormApelidosBanco'
import { FormFatura } from '@/components/FormFatura'
import type { ConfigFatura, ContarFatura } from '@/lib/financas/fatura'

type Props = { config: ConfigFatura; contar: ContarFatura; bancos?: BancoParaNomear[] }

const cartao = 'rounded-2xl bg-white p-5 shadow-sm ring-1 ring-zinc-200'

export function PainelConfiguracoes({ config, contar, bancos = [] }: Props) {
  return (
    <>
      <CabecalhoAzul rotulo="Configurações" voltar={{ href: '/contas', rotulo: 'Mês' }} />
      <main className="mx-auto -mt-8 flex w-full max-w-2xl flex-col gap-4 px-5">
        <section aria-label="Cartão de crédito" className={cartao}>
          <h2 className="mb-4 text-xl font-medium text-zinc-900">Cartão de crédito</h2>
          <FormFatura atual={{ ...config, contar }} />
        </section>

        <section aria-label="Nomes dos bancos" className={cartao}>
          <h2 className="text-xl font-medium text-zinc-900">Nomes dos bancos</h2>
          <p className="mt-1 text-base text-zinc-600">Dê um nome curto às suas contas e cartões. Ele aparece em todas as telas.</p>
          <div className="mt-2">
            <FormApelidosBanco bancos={bancos} />
          </div>
        </section>

        <section aria-label="Categorias" className={cartao}>
          <h2 className="text-xl font-medium text-zinc-900">Categorias</h2>
          <p className="mt-1 text-base text-zinc-600">Crie, renomeie ou apague as categorias que você usa para organizar os gastos.</p>
          <Link href="/contas/categorias" className="mt-3 flex min-h-12 items-center justify-between rounded-xl bg-lev-azul/10 px-4 text-base font-semibold text-lev-azul">
            Gerenciar categorias
            <span aria-hidden>›</span>
          </Link>
        </section>
      </main>
    </>
  )
}
