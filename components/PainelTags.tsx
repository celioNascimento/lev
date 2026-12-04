import { CabecalhoModulo } from '@/components/CabecalhoModulo'
import { FormTag } from '@/components/FormTag'
import { ListaDeCards } from '@/components/ListaDeCards'
import { itemDeTag } from '@/lib/financas/tags-lista'
import type { Tag } from '@/lib/financas/tags'

const cartao = 'rounded-2xl bg-lev-card p-5 shadow-sm ring-1 ring-zinc-200'

export type ItemDeTag = { tag: Tag; total: number; quantidade: number }

// Todas as tags da casa, com quanto cada uma já somou, e o formulário para criar outra.
export function PainelTags({ itens }: { itens: ItemDeTag[] }) {
  return (
    <>
      <CabecalhoModulo rotulo="Tags" voltar={{ href: '/contas', rotulo: 'Mês' }} />
      <main className="mx-auto mt-4 flex w-full max-w-2xl flex-col gap-4 px-5">
        {itens.length === 0 ? (
          <section aria-label="Suas tags" className={cartao}>
            <h2 className="text-xl font-medium text-zinc-900">Suas tags</h2>
            <p className="mt-2 text-base text-zinc-600">Nenhuma ainda. Crie uma abaixo, por exemplo &quot;Viagem&quot;, para saber exatamente quanto foi gasto nela.</p>
          </section>
        ) : (
          <ListaDeCards secoes={[{ titulo: 'Suas tags', itens: itens.map(({ tag, total, quantidade }) => itemDeTag(tag, total, quantidade)) }]} />
        )}

        <section aria-label="Nova tag" className={cartao}>
          <h2 className="mb-3 text-xl font-medium text-zinc-900">Criar tag</h2>
          <FormTag />
        </section>
      </main>
    </>
  )
}
