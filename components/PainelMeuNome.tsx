import { CabecalhoModulo } from '@/components/CabecalhoModulo'
import { FormNome } from '@/components/FormNome'
import { ROTAS_CONFIG } from '@/lib/configuracoes'

// Configurações > Meu nome: mudar o nome que as pessoas da casa veem.
export function PainelMeuNome({ nome }: { nome: string | null }) {
  return (
    <>
      <CabecalhoModulo rotulo="Meu nome" voltar={{ href: ROTAS_CONFIG.inicio, rotulo: 'Configurações' }} />
      <main className="mx-auto mt-4 w-full max-w-2xl px-5">
        <section className="rounded-2xl bg-lev-card p-5 shadow-sm ring-1 ring-zinc-200">
          <FormNome nomeAtual={nome} />
        </section>
      </main>
    </>
  )
}
