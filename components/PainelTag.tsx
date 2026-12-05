import { CabecalhoModulo } from '@/components/CabecalhoModulo'
import { ListaComprasDaTag, SugestoesDaTag } from '@/components/ComprasDaTag'
import { BotaoApagarTag, FormTag } from '@/components/FormTag'
import { formatarDia, formatarPct, formatarReais } from '@/lib/financas/formatar'
import type { CompraDaTag, ResumoDaTag, Tag } from '@/lib/financas/tags'

const cartao = 'rounded-2xl bg-lev-card p-5 shadow-sm ring-1 ring-zinc-200'

type Props = { tag: Tag; resumo: ResumoDaTag; sugestoes: CompraDaTag[] }

// Uma tag: quanto já somou, as compras que o Levia sugere para o período (você confirma) e as que já têm a tag.
export function PainelTag({ tag, resumo, sugestoes }: Props) {
  return (
    <>
      <CabecalhoModulo
        rotulo={tag.nome}
        titulo={tag.nome}
        voltar={{ href: '/contas/tags', rotulo: 'Tags' }}
        painel={{
          rotulo: 'Configurar tag',
          titulo: 'Configurar tag',
          conteudo: (
            <div className="mt-4 flex flex-col gap-5">
              <FormTag tag={tag} />
              <div className="border-t border-zinc-100 pt-3">
                <BotaoApagarTag tag={tag} />
              </div>
            </div>
          ),
        }}
        colunas={[
          { rotulo: 'Compras', valor: String(resumo.quantidade) },
          { rotulo: 'Total gasto', valor: formatarReais(resumo.total) },
          { rotulo: 'Maior compra', valor: formatarReais(resumo.maior) },
        ]}
      />
      <main className="mx-auto mt-4 flex w-full max-w-2xl flex-col gap-4 px-5">
        {(tag.inicio && tag.fim) || tag.foraDaMedia ? (
          <p className="px-1 text-sm text-zinc-600">
            {tag.inicio && tag.fim ? `Período: ${formatarDia(tag.inicio)} a ${formatarDia(tag.fim)}. ` : ''}
            {tag.foraDaMedia ? 'Fora da média: estes gastos não entram nas médias nem nos tetos sugeridos, mas contam no mês.' : ''}
          </p>
        ) : null}

        {sugestoes.length > 0 && (
          <section aria-label="Compras sugeridas" className={cartao}>
            <h2 className="text-xl font-medium text-zinc-900">Compras do período</h2>
            <p className="mt-1 text-base text-zinc-600">Estas compras caíram nas datas da tag. Desmarque as que não eram e confirme.</p>
            <SugestoesDaTag tagId={tag.id} compras={sugestoes} />
          </section>
        )}

        <section aria-label="Compras da tag" className={cartao}>
          <h2 className="text-xl font-medium text-zinc-900">Compras com esta tag</h2>
          {resumo.compras.length === 0 ? (
            <p className="mt-2 text-base text-zinc-600">Nenhuma compra ainda.{tag.inicio && tag.fim ? '' : ' Dê um período à tag (em ⋮) para o Levia sugerir as compras.'}</p>
          ) : (
            <ListaComprasDaTag tagId={tag.id} compras={resumo.compras} />
          )}
        </section>

        {resumo.porGrupo.length > 0 && (
          <section aria-label="Por categoria" className={cartao}>
            <h2 className="text-xl font-medium text-zinc-900">Por categoria</h2>
            <ul className="mt-2 divide-y divide-zinc-100">
              {resumo.porGrupo.map((g) => (
                <li key={g.grupo} className="flex items-baseline justify-between gap-3 py-2.5 text-base">
                  <span className="text-zinc-900">
                    {g.grupo} <span className="text-sm text-zinc-500">{formatarPct(resumo.total > 0 ? Math.round((g.total / resumo.total) * 1000) / 10 : 0)}</span>
                  </span>
                  <span className="font-semibold tabular-nums text-zinc-900">{formatarReais(g.total)}</span>
                </li>
              ))}
            </ul>
          </section>
        )}
      </main>
    </>
  )
}
