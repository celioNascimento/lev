import { CabecalhoModulo } from '@/components/CabecalhoModulo'
import { FormImportar, type DestinoImportacao } from '@/components/FormImportar'
import { ListaImportacoes } from '@/components/ListaImportacoes'
import type { LoteFeito } from '@/services/importacao'

type Props = { destinos: DestinoImportacao[]; lotes: LoteFeito[] }

const cartao = 'rounded-2xl bg-lev-card p-5 shadow-sm ring-1 ring-zinc-200'

export function PainelImportar({ destinos, lotes }: Props) {
  return (
    <>
      <CabecalhoModulo rotulo="Importar extratos" voltar={{ href: '/contas/configuracoes', rotulo: 'Configurações' }} />
      <main className="mx-auto mt-4 flex w-full max-w-2xl flex-col gap-4 px-5">
        <section aria-label="Novo arquivo" className={cartao}>
          <h2 className="mb-1 text-xl font-medium text-zinc-900">Trazer meses anteriores</h2>
          <p className="mb-4 text-base text-zinc-600">Escolha a conta e os arquivos baixados do app do Nubank. O Levia mostra o que é novo antes de gravar e ignora o que já existe.</p>
          <FormImportar destinos={destinos} />
        </section>
        <section aria-label="Importações feitas" className={cartao}>
          <h2 className="mb-2 text-xl font-medium text-zinc-900">Importações feitas</h2>
          <ListaImportacoes lotes={lotes} />
        </section>
      </main>
    </>
  )
}
