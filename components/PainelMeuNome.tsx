import { CabecalhoModulo } from '@/components/CabecalhoModulo'
import { FormMinhaData } from '@/components/FormDataDaFamilia'
import { FormNome } from '@/components/FormNome'
import { ROTAS_CONFIG } from '@/lib/configuracoes'
import type { DataDaFamilia } from '@/lib/familia/datas'

type Props = { nome: string | null; data?: DataDaFamilia | null; podeData?: boolean }

// Configurações > Meu perfil: o nome que as pessoas da casa veem e o seu aniversário (a família lembra de você nessa data).
export function PainelMeuNome({ nome, data = null, podeData = false }: Props) {
  return (
    <>
      <CabecalhoModulo rotulo="Meu perfil" voltar={{ href: ROTAS_CONFIG.inicio, rotulo: 'Configurações' }} />
      <main className="mx-auto mt-4 flex w-full max-w-2xl flex-col gap-4 px-5">
        <section className="rounded-2xl bg-lev-card p-5 shadow-sm ring-1 ring-zinc-200">
          <FormNome nomeAtual={nome} />
        </section>
        {podeData ? (
          <section aria-label="Meu aniversário" className="flex flex-col gap-3 rounded-2xl bg-lev-card p-5 shadow-sm ring-1 ring-zinc-200">
            <h2 className="text-base font-medium text-zinc-900">Meu aniversário</h2>
            {nome === null ? <p className="text-sm text-zinc-600">Escolha o seu nome acima para poder informar o aniversário.</p> : <FormMinhaData dataAtual={data} />}
          </section>
        ) : null}
      </main>
    </>
  )
}
