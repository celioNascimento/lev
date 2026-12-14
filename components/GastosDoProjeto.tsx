import { MarcarProjeto } from '@/components/MarcarProjeto'
import { formatarDia, formatarReais } from '@/lib/financas/formatar'
import type { CompraAvulsa, GastosDoProjeto as Gastos, PrevistoXGasto } from '@/lib/projetos/gastos'
import type { OpcaoProjeto } from '@/services/projetos-repo'

const cartao = 'rounded-2xl bg-lev-card p-5 shadow-sm ring-1 ring-zinc-200'
const dia = (iso: string) => formatarDia(iso.slice(0, 10))

// Gastos reais do projeto: previsto x gasto por item e as compras marcadas. Em "Adicionar compra", as compras recentes que ainda não são de projeto nenhum.
export function GastosDoProjeto({ projeto, gastos, comparativo, avulsas }: { projeto: OpcaoProjeto; gastos: Gastos; comparativo: PrevistoXGasto; avulsas: CompraAvulsa[] }) {
  const aqui = [projeto]
  return (
    <section id="gastos" aria-label="Gastos do projeto" className={cartao}>
      <h2 className="text-xl font-medium text-zinc-900">Gastos do projeto</h2>
      <p className="mt-1 text-base text-zinc-600">As compras que você marcar como deste projeto entram aqui e deixam de pesar na média de gastos da casa.</p>

      {comparativo.linhas.length > 0 && (
        <ul aria-label="Previsto e gasto por item" className="mt-3 divide-y divide-zinc-100">
          {comparativo.linhas.map((l) => (
            <li key={l.id} className="py-3">
              <span className="flex items-baseline justify-between gap-3">
                <span className="min-w-0 truncate text-base text-zinc-900">{l.nome}</span>
                <span className="shrink-0 text-right text-sm tabular-nums text-zinc-700">
                  {formatarReais(l.gasto)} de {formatarReais(l.previsto)}
                  <span className={`block ${l.falta < 0 ? 'text-red-800' : 'text-zinc-600'}`}>{l.falta < 0 ? `passou ${formatarReais(-l.falta)}` : `faltam ${formatarReais(l.falta)}`}</span>
                </span>
              </span>
              <span aria-hidden className="mt-2 block h-2 rounded-full bg-zinc-100">
                <span className={`block h-2 rounded-full ${l.falta < 0 ? 'bg-lev-vermelho' : 'bg-lev-destaque'}`} style={{ width: `${l.previsto > 0 ? Math.min(100, Math.max(l.gasto > 0 ? 3 : 0, (l.gasto / l.previsto) * 100)) : l.gasto > 0 ? 100 : 0}%` }} />
              </span>
            </li>
          ))}
        </ul>
      )}
      {comparativo.semItem > 0 && <p className="mt-2 text-sm text-zinc-600">Sem item: {formatarReais(comparativo.semItem)}</p>}
      <p className="mt-3 flex items-baseline justify-between gap-3 border-t border-lev-ouro/50 pt-2 text-base text-zinc-900">
        <span>Total gasto</span>
        <span className="text-lg font-semibold tabular-nums">{formatarReais(comparativo.gasto)} <span className="text-base font-normal text-zinc-700">de {formatarReais(comparativo.previsto)}</span></span>
      </p>

      <h3 className="mt-5 text-base font-semibold text-zinc-900">Compras marcadas</h3>
      {gastos.compras.length === 0 ? (
        <p className="mt-1 text-base text-zinc-600">Nenhuma compra marcada ainda.</p>
      ) : (
        <ul aria-label="Compras marcadas" className="divide-y divide-zinc-100">
          {gastos.compras.map((c) => (
            <li key={c.id} className="flex items-start justify-between gap-3 py-2.5">
              <span className="min-w-0">
                <span className="block truncate text-base text-zinc-900">{c.descricao}</span>
                <span className="block text-sm text-zinc-600">{dia(c.data)}{c.itemId ? ` · ${projeto.itens.find((i) => i.id === c.itemId)?.nome ?? 'item apagado'}` : ' · sem item'}</span>
                <MarcarProjeto linha={{ id: c.id, descricao: c.descricao, projeto: { projetoId: projeto.id, itemId: c.itemId }, parcelada: c.parcelada }} opcoes={aqui} />
              </span>
              <span className="shrink-0 text-base font-semibold tabular-nums text-zinc-900">{formatarReais(c.valor)}</span>
            </li>
          ))}
        </ul>
      )}

      <details className="mt-4">
        <summary className="min-h-11 cursor-pointer py-2 text-base font-semibold text-lev-destaque">+ Adicionar compra</summary>
        {avulsas.length === 0 ? (
          <p className="text-base text-zinc-600">Nenhuma compra recente fora de projetos.</p>
        ) : (
          <ul aria-label="Compras recentes" className="divide-y divide-zinc-100">
            {avulsas.map((c) => (
              <li key={c.id} className="flex items-start justify-between gap-3 py-2.5">
                <span className="min-w-0">
                  <span className="block truncate text-base text-zinc-900">{c.descricao}</span>
                  <span className="block text-sm text-zinc-600">{dia(c.data)}</span>
                  <MarcarProjeto linha={{ id: c.id, descricao: c.descricao, projeto: null, parcelada: c.parcelada }} opcoes={aqui} />
                </span>
                <span className="shrink-0 text-base tabular-nums text-zinc-900">{formatarReais(c.valor)}</span>
              </li>
            ))}
          </ul>
        )}
      </details>
    </section>
  )
}
