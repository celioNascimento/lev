import { CabecalhoModulo } from '@/components/CabecalhoModulo'
import { FormEspacosDasContas, type ContaParaMover } from '@/components/FormEspacosDasContas'
import { ROTAS_CONFIG } from '@/lib/configuracoes'

export function PainelEspacosDasContas({ contas = [], temEspacos = true }: { contas?: ContaParaMover[]; temEspacos?: boolean }) {
  return (
    <>
      <CabecalhoModulo rotulo="Espaço de cada conta" voltar={{ href: ROTAS_CONFIG.inicio, rotulo: 'Configurações' }} />
      <main className="mx-auto mt-4 flex w-full max-w-2xl flex-col gap-4 px-5">
        <section aria-label="Espaço de cada conta" className="rounded-2xl bg-lev-card p-5 shadow-sm ring-1 ring-zinc-200">
          {temEspacos ? (
            <>
              <p className="text-base text-zinc-600">Escolha o que é seu (Meu) e o que é de todos (Família). Antes de mover, mostramos o que muda e você confirma.</p>
              <div className="mt-2"><FormEspacosDasContas contas={contas} /></div>
            </>
          ) : (
            <p className="text-base text-zinc-600">Você ainda não tem um espaço pessoal além da Família.</p>
          )}
        </section>
      </main>
    </>
  )
}
