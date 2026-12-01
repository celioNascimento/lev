import { CabecalhoModulo } from '@/components/CabecalhoModulo'
import { FormNovaCategoria, LinhaCategoria } from '@/components/GerenciarCategorias'

type Props = {
  proprias: { nome: string; compras: number }[]
  // Categorias que já vêm com o Lev: só leitura.
  doLev: string[]
}

const cartao = 'rounded-2xl bg-lev-card p-5 shadow-sm ring-1 ring-zinc-200'

export function PainelCategorias({ proprias, doLev }: Props) {
  return (
    <>
      <CabecalhoModulo rotulo="Categorias" voltar={{ href: '/contas/configuracoes', rotulo: 'Configurações' }} />
      <main className="mx-auto mt-4 flex w-full max-w-2xl flex-col gap-4 px-5">
        <section aria-label="Nova categoria" className={cartao}>
          <h2 className="mb-3 text-xl font-medium text-zinc-900">Criar categoria</h2>
          <FormNovaCategoria />
          <p className="mt-3 text-sm text-zinc-600">Depois de criar, escolha a categoria em qualquer compra: toque no nome da categoria da compra.</p>
        </section>

        <section aria-label="Suas categorias" className={cartao}>
          <h2 className="text-xl font-medium text-zinc-900">Suas categorias</h2>
          {proprias.length === 0 ? (
            <p className="mt-2 text-base text-zinc-600">Você ainda não criou nenhuma. As categorias abaixo já vêm com o Lev.</p>
          ) : (
            <ul className="mt-2 divide-y divide-zinc-100">
              {proprias.map((c) => <LinhaCategoria key={c.nome} nome={c.nome} compras={c.compras} />)}
            </ul>
          )}
        </section>

        <section aria-label="Categorias do Lev" className={cartao}>
          <h2 className="text-xl font-medium text-zinc-900">Categorias do Lev</h2>
          <p className="mt-1 text-sm text-zinc-600">Fixas: não dá para renomear nem apagar.</p>
          <ul className="mt-3 flex flex-wrap gap-2">
            {doLev.map((g) => <li key={g} className="rounded-full bg-zinc-100 px-3 py-1.5 text-base text-zinc-800">{g}</li>)}
          </ul>
        </section>
      </main>
    </>
  )
}
