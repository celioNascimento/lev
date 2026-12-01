import { CabecalhoModulo } from '@/components/CabecalhoModulo'
import { FormContasQueAparecem, type ContaParaEscolher } from '@/components/FormContasQueAparecem'
import { ROTAS_CONFIG } from '@/lib/configuracoes'

export function PainelContasQueAparecem({ contas = [] }: { contas?: ContaParaEscolher[] }) {
  return (
    <>
      <CabecalhoModulo rotulo="Contas que aparecem" voltar={{ href: ROTAS_CONFIG.inicio, rotulo: 'Configurações' }} />
      <main className="mx-auto mt-4 flex w-full max-w-2xl flex-col gap-4 px-5">
        <section aria-label="Contas que aparecem" className="rounded-2xl bg-lev-card p-5 shadow-sm ring-1 ring-zinc-200">
          <p className="text-base text-zinc-600">
            Escolha quais contas aparecem na lista do card Contas. Esconder só tira da lista: o total e os saldos continuam somando todas. Vale neste aparelho.
          </p>
          {contas.length === 0 ? <p className="mt-3 text-base text-zinc-600">Nenhuma conta conectada ainda.</p> : <div className="mt-2"><FormContasQueAparecem contas={contas} /></div>}
        </section>
      </main>
    </>
  )
}
