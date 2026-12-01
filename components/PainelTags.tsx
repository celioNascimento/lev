import Link from 'next/link'
import { CabecalhoModulo } from '@/components/CabecalhoModulo'
import { FormTag } from '@/components/FormTag'
import { formatarDia, formatarReais } from '@/lib/financas/formatar'
import type { Tag } from '@/lib/financas/tags'

const cartao = 'rounded-2xl bg-lev-card p-5 shadow-sm ring-1 ring-zinc-200'

export type ItemDeTag = { tag: Tag; total: number; quantidade: number }

// Todas as tags da casa, com quanto cada uma já somou, e o formulário para criar outra.
export function PainelTags({ itens }: { itens: ItemDeTag[] }) {
  return (
    <>
      <CabecalhoModulo rotulo="Tags" voltar={{ href: '/contas', rotulo: 'Mês' }} />
      <main className="mx-auto mt-4 flex w-full max-w-2xl flex-col gap-4 px-5">
        <section aria-label="Suas tags" className={cartao}>
          <h2 className="text-xl font-medium text-zinc-900">Suas tags</h2>
          {itens.length === 0 ? (
            <p className="mt-2 text-base text-zinc-600">Nenhuma ainda. Crie uma abaixo, por exemplo &quot;Viagem&quot;, para saber exatamente quanto foi gasto nela.</p>
          ) : (
            <ul className="mt-2 divide-y divide-zinc-100">
              {itens.map(({ tag, total, quantidade }) => (
                <li key={tag.id}>
                  <Link href={`/contas/tags/${tag.id}`} className="flex min-h-14 items-center justify-between gap-3 py-3">
                    <span className="min-w-0">
                      <span className="block truncate text-base font-medium text-zinc-900">{tag.nome}</span>
                      <span className="block text-sm text-zinc-600">
                        {quantidade} {quantidade === 1 ? 'compra' : 'compras'}
                        {tag.inicio && tag.fim ? ` · ${formatarDia(tag.inicio)} a ${formatarDia(tag.fim)}` : ''}
                        {tag.foraDaMedia ? ' · fora da média' : ''}
                      </span>
                    </span>
                    <span className="shrink-0 text-base font-semibold tabular-nums text-zinc-900">{formatarReais(total)}</span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section aria-label="Nova tag" className={cartao}>
          <h2 className="mb-3 text-xl font-medium text-zinc-900">Criar tag</h2>
          <FormTag />
        </section>
      </main>
    </>
  )
}
