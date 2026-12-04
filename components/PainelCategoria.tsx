import { CabecalhoModulo } from '@/components/CabecalhoModulo'
import { EditorCategoria } from '@/components/EditorCategoria'
import { SeloOculta } from '@/components/SeloOculta'
import { diaMes } from '@/lib/financas/fatura'
import { formatarPct, formatarReais } from '@/lib/financas/formatar'
import type { GastosDaCategoria } from '@/lib/financas/gastos-categoria'
import { limiteFuturo } from '@/lib/financas/previsao'

type Props = { dados: GastosDaCategoria; mesAtual: string; grupos: string[]; subsCriadas?: { grupo: string; sub: string }[] }

// Os gastos de uma categoria no mês, do maior para o menor. Só apresenta: a lista já vem pronta e bate com o total do card.
export function PainelCategoria({ dados, mesAtual, grupos, subsCriadas }: Props) {
  const { grupo, mes, total, quantidade, participacao, gastos, porSub } = dados
  // Só vale mostrar a divisão quando há alguma subcategoria no mês.
  const dividir = porSub.some((s) => s.sub !== null)
  return (
    <>
      <CabecalhoModulo
        rotulo={`Gastos em ${grupo}`}
        titulo={grupo}
        mesAbaixo
        colunas={[
          { rotulo: 'Compras', valor: String(quantidade) },
          { rotulo: 'Gastos', valor: formatarReais(total) },
          { rotulo: 'Do que saiu', valor: formatarPct(participacao) },
        ]}
        mes={{ atual: mes, hoje: mesAtual, rota: '/contas/categoria', limite: limiteFuturo(mesAtual), consulta: `grupo=${encodeURIComponent(grupo)}` }}
        voltar={{ href: `/contas?mes=${mes}`, rotulo: 'Mês' }}
      />
      <main className="mx-auto mt-4 flex w-full max-w-2xl flex-col gap-4 px-5 pb-10">
        {dividir && (
          <section aria-label={`Subcategorias de ${grupo}`} className="rounded-2xl bg-lev-card p-5 shadow-sm ring-1 ring-zinc-200">
            <h2 className="text-lg font-medium text-zinc-900">Por subcategoria</h2>
            <ul className="mt-3 divide-y divide-zinc-100">
              {porSub.map((s) => (
                <li key={s.sub ?? '(sem)'} className="flex items-baseline justify-between gap-3 py-2.5 first:pt-0 last:pb-0">
                  <span className="min-w-0 truncate text-base text-zinc-900">
                    {s.sub ?? 'Sem subcategoria'} <span className="text-sm text-zinc-600">· {s.quantidade} {s.quantidade === 1 ? 'compra' : 'compras'}</span>
                  </span>
                  <span className="shrink-0 whitespace-nowrap text-base font-semibold tabular-nums text-zinc-900">{formatarReais(s.total)}</span>
                </li>
              ))}
            </ul>
          </section>
        )}
        <section aria-label={`Compras de ${grupo}`} className="rounded-2xl bg-lev-card p-5 shadow-sm ring-1 ring-zinc-200">
          {gastos.length === 0 ? (
            <p className="text-base text-zinc-600">Nenhum gasto nesta categoria neste mês.</p>
          ) : (
            <ul className="divide-y divide-zinc-100">
              {gastos.map((g) => g.reservada ? (
                // Escondida de quem lê: só texto neutro, dia e valor. Sem categoria e sem clique.
                <li key={g.id} className="flex items-start justify-between gap-3 py-3 first:pt-0 last:pb-0">
                  <span className="min-w-0">
                    <span className="block truncate text-base text-zinc-900">{g.descricao}</span>
                    <span className="block text-sm text-zinc-600">{diaMes(g.dia)}</span>
                  </span>
                  <span className={`shrink-0 whitespace-nowrap text-base font-semibold tabular-nums ${g.valor < 0 ? 'text-lev-verde' : 'text-zinc-900'}`}>
                    {g.valor < 0 ? `+ ${formatarReais(-g.valor)}` : formatarReais(g.valor)}
                  </span>
                </li>
              ) : (
                <li key={g.id} className="flex items-start justify-between gap-3 py-3 first:pt-0 last:pb-0">
                  <span className="min-w-0">
                    <span className="block truncate text-base text-zinc-900">{g.descricao}</span>
                    {g.sub && <span className="block text-sm text-zinc-700">{g.sub}</span>}
                    {g.nota && <span className="block text-sm text-zinc-700">{g.nota}</span>}
                    <span className="block text-sm text-zinc-600">
                      {diaMes(g.dia)} · {g.origem === 'cartao' ? 'Cartão' : 'Conta'}
                      {g.parcela && ` · parcela ${g.parcela.atual}/${g.parcela.total}`}
                      {g.valor < 0 && ' · estorno'}
                    </span>
                    <SeloOculta ate={g.ocultaAte} />
                    <EditorCategoria transacao={{ id: g.id, descricao: g.descricao, grupo, nota: g.nota, sub: g.sub, ocultaAte: g.ocultaAte }} grupos={grupos} subsCriadas={subsCriadas} />
                  </span>
                  <span className={`shrink-0 whitespace-nowrap text-base font-semibold tabular-nums ${g.valor < 0 ? 'text-lev-verde' : 'text-zinc-900'}`}>
                    {g.valor < 0 ? `+ ${formatarReais(-g.valor)}` : formatarReais(g.valor)}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>
        <p className="px-1 text-sm text-zinc-600">
          A soma é a mesma de &quot;Onde o dinheiro foi&quot;. As compras contam no mês em que foram feitas, inclusive as do cartão, e estorno abate da categoria.
        </p>
      </main>
    </>
  )
}
