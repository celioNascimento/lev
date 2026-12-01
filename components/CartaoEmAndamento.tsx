import { diaMes } from '@/lib/financas/fatura'
import type { CartaoEmAndamento as Dados } from '@/lib/financas/cartao-andamento'
import { formatarReais } from '@/lib/financas/formatar'
import { rotuloMes } from '@/lib/financas/periodo'

const VISIVEIS = 10

// No mês atual: o que está sendo gasto no cartão agora. Essas compras são da próxima fatura e por isso não entram nos números do mês (que mostram a fatura que vence nele).
export function CartaoEmAndamento({ dados }: { dados: Dados }) {
  const nomeDoMes = rotuloMes(dados.mes).split(' de ')[0]
  const linhas = dados.porDia.flatMap((d) => d.compras)
  const primeiras = linhas.slice(0, VISIVEIS)
  const demais = linhas.slice(VISIVEIS)
  const linha = (c: (typeof linhas)[number]) => (
    <li key={c.id} className="flex items-baseline justify-between gap-3 py-2.5">
      <span className="min-w-0 truncate text-base text-zinc-900">
        <span className="text-zinc-500">{c.dia.slice(8, 10)}/{c.dia.slice(5, 7)}</span> · {c.descricao}
      </span>
      <span className="shrink-0 text-base font-semibold tabular-nums text-zinc-900">{c.estimada ? '≈ ' : ''}{formatarReais(c.valor)}</span>
    </li>
  )

  return (
    <section aria-label="Cartão em andamento" className="rounded-2xl bg-lev-card p-5 shadow-sm ring-1 ring-zinc-200">
      <div className="flex items-baseline justify-between gap-3">
        <h2 className="text-xl font-medium text-zinc-900">Cartão: o que está sendo gasto</h2>
        <p className="shrink-0 text-xl font-medium tabular-nums text-zinc-900">{formatarReais(dados.total)}</p>
      </div>
      <p className="mt-1 text-sm text-zinc-600">
        Fatura de {nomeDoMes}: fecha {diaMes(dados.fecha)} e vence {diaMes(dados.vence)}. Estas compras entram nela, por isso ainda não estão nos números do mês.
      </p>
      {linhas.length === 0 ? (
        <p className="mt-3 text-base text-zinc-600">Nenhuma compra nesta fatura ainda.</p>
      ) : (
        <>
          <ul className="mt-2 divide-y divide-zinc-100">{primeiras.map(linha)}</ul>
          {demais.length > 0 && (
            <details className="group">
              <summary className="flex min-h-11 cursor-pointer list-none items-center text-base font-semibold text-lev-destaque [&::-webkit-details-marker]:hidden">
                <span className="group-open:hidden">Ver todas ({linhas.length})</span>
                <span className="hidden group-open:inline">Mostrar menos</span>
              </summary>
              <ul className="divide-y divide-zinc-100 border-t border-zinc-100">{demais.map(linha)}</ul>
            </details>
          )}
        </>
      )}
    </section>
  )
}
