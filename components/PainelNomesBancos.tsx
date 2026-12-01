import { CabecalhoModulo } from '@/components/CabecalhoModulo'
import { FormApelidosBanco, type BancoParaNomear } from '@/components/FormApelidosBanco'
import { ROTAS_CONFIG } from '@/lib/configuracoes'

export function PainelNomesBancos({ bancos = [] }: { bancos?: BancoParaNomear[] }) {
  return (
    <>
      <CabecalhoModulo rotulo="Nomes dos bancos" voltar={{ href: ROTAS_CONFIG.inicio, rotulo: 'Configurações' }} />
      <main className="mx-auto mt-4 flex w-full max-w-2xl flex-col gap-4 px-5">
        <section aria-label="Nomes dos bancos" className="rounded-2xl bg-lev-card p-5 shadow-sm ring-1 ring-zinc-200">
          <p className="text-base text-zinc-600">Dê um nome curto às suas contas e cartões. Ele aparece em todas as telas.</p>
          <div className="mt-2">
            <FormApelidosBanco bancos={bancos} />
          </div>
        </section>
      </main>
    </>
  )
}
