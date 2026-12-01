import { CabecalhoModulo } from '@/components/CabecalhoModulo'
import { FormEspacosDasContas, type ContaParaMover } from '@/components/FormEspacosDasContas'
import { FormEspacosDosInvestimentos, type InvestimentoParaMover } from '@/components/FormEspacosDosInvestimentos'
import { ROTAS_CONFIG } from '@/lib/configuracoes'

const cartao = 'rounded-2xl bg-lev-card p-5 shadow-sm ring-1 ring-zinc-200'

export function PainelEspacosDasContas({ contas = [], investimentos = [], temEspacos = true }: { contas?: ContaParaMover[]; investimentos?: InvestimentoParaMover[]; temEspacos?: boolean }) {
  return (
    <>
      <CabecalhoModulo rotulo="Espaço de cada conta" voltar={{ href: ROTAS_CONFIG.inicio, rotulo: 'Configurações' }} />
      <main className="mx-auto mt-4 flex w-full max-w-2xl flex-col gap-4 px-5">
        <section aria-label="Espaço de cada conta" className={cartao}>
          {temEspacos ? (
            <>
              <p className="text-base text-zinc-600">Escolha o que é seu (Meu) e o que é de todos (Família). Antes de mover, mostramos o que muda e você confirma.</p>
              <div className="mt-2"><FormEspacosDasContas contas={contas} /></div>
            </>
          ) : (
            <p className="text-base text-zinc-600">Você ainda não tem um espaço pessoal além da Família.</p>
          )}
        </section>
        {temEspacos && (
          <section aria-label="Espaço de cada investimento" className={cartao}>
            <h2 className="text-xl font-medium text-zinc-900">Investimentos</h2>
            <p className="mt-1 text-base text-zinc-600">Cada aplicação pode ficar em Meu ou na Família. O histórico e a categoria dela vão junto.</p>
            <div className="mt-2"><FormEspacosDosInvestimentos investimentos={investimentos} /></div>
          </section>
        )}
      </main>
    </>
  )
}
