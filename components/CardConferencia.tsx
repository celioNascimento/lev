import { formatarReais } from '@/lib/financas/formatar'
import type { Alerta } from '@/lib/financas/conferencia'

const dataCurta = (dia: string) => `${dia.slice(8, 10)}/${dia.slice(5, 7)}`

export function CardConferencia({ alertas }: { alertas: Alerta[] }) {
  return (
    <section aria-label="Conferência dos lançamentos" className="rounded-2xl bg-lev-card p-5 shadow-sm ring-1 ring-zinc-200">
      <h2 className="text-xl font-medium text-zinc-900">Conferência</h2>
      {alertas.length === 0 ? (
        <p className="mt-2 text-base text-lev-verde">Nada estranho nos lançamentos dos últimos meses.</p>
      ) : (
        <>
          <p className="mt-2 text-base text-zinc-700">
            {alertas.length === 1 ? '1 lançamento merece uma olhada.' : `${alertas.length} pontos merecem uma olhada.`} Se estiver certo, escreva uma observação na compra e ela sai desta lista.
          </p>
          <ul className="mt-3 divide-y divide-zinc-100">
            {alertas.map((a) => (
              <li key={a.chave} className="py-3 first:pt-0">
                <p className="text-base font-medium text-amber-800">{a.titulo}</p>
                <p className="text-sm text-zinc-600">{a.motivo}</p>
                <ul className="mt-1.5 space-y-0.5">
                  {a.itens.map((i) => (
                    <li key={i.id} className="flex items-baseline justify-between gap-3 text-base text-zinc-900">
                      <span className="min-w-0 truncate">
                        {dataCurta(i.dia)}{i.hora ? ` ${i.hora}` : ''} · {i.descricao}
                      </span>
                      <span className="whitespace-nowrap">{formatarReais(i.valor)}</span>
                    </li>
                  ))}
                </ul>
              </li>
            ))}
          </ul>
        </>
      )}
    </section>
  )
}
