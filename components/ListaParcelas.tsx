import Link from 'next/link'
import { formatarReais, primeiraMaiuscula } from '@/lib/financas/formatar'
import { rotuloMes } from '@/lib/financas/periodo'
import type { ParcelaPrevista } from '@/lib/financas/previsao'

// Parcelas já lançadas que chegam num mês futuro.
// `limite` + `verTodas`: no resumo mostra só as maiores e leva à tela com a lista inteira.
export function ListaParcelas({ parcelas, total, mes, limite, verTodas }: { parcelas: ParcelaPrevista[]; total: number; mes: string; limite?: number; verTodas?: string }) {
  const resumo = limite !== undefined && verTodas !== undefined && parcelas.length > limite
  const visiveis = resumo ? [...parcelas].sort((a, b) => b.valor - a.valor).slice(0, limite) : parcelas
  return (
    <section aria-label="Parcelas do mês" className="rounded-2xl bg-lev-card p-4 shadow-sm ring-1 ring-zinc-200">
      <div className="flex items-baseline justify-between gap-3">
        <h2 className="text-xl font-medium text-zinc-900">Parcelas que chegam</h2>
        <p className="text-xl font-medium tabular-nums text-zinc-900">{formatarReais(total)}</p>
      </div>
      {parcelas.length === 0 ? (
        <p className="mt-2 text-base text-zinc-600">Nenhuma parcela conhecida para {primeiraMaiuscula(rotuloMes(mes))}.</p>
      ) : (
        <ul className="mt-3 flex flex-col divide-y divide-zinc-100">
          {visiveis.map((p, i) => (
            <li key={`${p.descricao}-${i}`} className="flex items-baseline justify-between gap-3 py-2 first:pt-0 last:pb-0">
              <span className="min-w-0 text-base text-zinc-900">
                <span className="block truncate">{p.descricao}</span>
                <span className="text-sm text-zinc-600">
                  {p.grupo} · parcela {p.atual}/{p.total}
                </span>
              </span>
              <span className="whitespace-nowrap text-base font-semibold tabular-nums text-zinc-900">{formatarReais(p.valor)}</span>
            </li>
          ))}
        </ul>
      )}
      {resumo && (
        <Link href={verTodas} className="mt-2 flex min-h-11 items-center text-base font-semibold text-lev-destaque">
          Ver todas as {parcelas.length} parcelas
        </Link>
      )}
      <p className="mt-3 text-sm text-zinc-600">Compras novas parceladas só aparecem aqui depois de feitas.</p>
    </section>
  )
}
