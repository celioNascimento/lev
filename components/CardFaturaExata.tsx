import { ConferenciaCompras } from '@/components/ConferenciaCompras'
import { FormTotalFatura } from '@/components/FormTotalFatura'
import { diaMes } from '@/lib/financas/fatura'
import type { ConferenciaFatura, StatusFatura } from '@/lib/financas/fatura-exata'
import { formatarReais } from '@/lib/financas/formatar'
import { rotuloMes } from '@/lib/financas/periodo'

type Props = {
  conferencia: ConferenciaFatura
  contaId: string
  digitada: { total: number; fechamento: string | null; vencimento: string | null } | null
  sugestaoPluggy: number | null
}

const STATUS: Record<StatusFatura, { rotulo: string; classe: string }> = {
  aberta: { rotulo: 'Aberta', classe: 'bg-lev-azul/10 text-lev-azul' },
  fechada: { rotulo: 'Fechada', classe: 'bg-amber-100 text-amber-900' },
  paga: { rotulo: 'Paga', classe: 'bg-emerald-100 text-emerald-900' },
}

// A fatura do mês como o app do cartão mostra: o total digitado manda, o Lev compara com as compras que leu.
export function CardFaturaExata({ conferencia: c, contaId, digitada, sugestaoPluggy }: Props) {
  const nome = rotuloMes(c.mes).split(' de ')[0]
  const status = STATUS[c.status]
  return (
    <section aria-label={`Fatura de ${nome}`} className="rounded-2xl bg-white p-5 shadow-sm ring-1 ring-zinc-200">
      <div className="flex items-baseline justify-between gap-3">
        <h2 className="text-xl font-medium text-zinc-900">Fatura de {nome}</h2>
        <span className={`rounded-full px-3 py-1 text-sm font-medium ${status.classe}`}>{status.rotulo}</span>
      </div>
      <p className="mt-1 text-sm text-zinc-600">Fecha {diaMes(c.fechamento)} · vence {diaMes(c.vencimento)}</p>

      <dl className="mt-4 flex flex-col gap-2 text-base">
        <div className="flex items-baseline justify-between gap-3">
          <dt className="text-zinc-700">Total no app</dt>
          <dd className="font-semibold text-zinc-900">{c.totalApp === null ? 'Não informado' : formatarReais(c.totalApp)}</dd>
        </div>
        <div className="flex items-baseline justify-between gap-3">
          <dt className="text-zinc-700">Compras lidas pelo Lev</dt>
          <dd className="font-semibold text-zinc-900">{formatarReais(c.soma)}</dd>
        </div>
        {c.diferenca !== null && (
          <div className="flex items-baseline justify-between gap-3 border-t border-zinc-100 pt-2">
            <dt className="font-medium text-zinc-900">Diferença</dt>
            <dd className={`font-semibold ${c.situacao === 'confere' ? 'text-lev-verde' : 'text-lev-vermelho'}`}>
              {c.situacao === 'confere' ? 'Confere' : c.situacao === 'falta' ? `Faltam ${formatarReais(c.diferenca)} no Lev` : `Sobram ${formatarReais(-c.diferenca)} no Lev`}
            </dd>
          </div>
        )}
      </dl>
      {c.situacao === 'sem_total' && <p className="mt-2 text-base text-zinc-700">Digite o total do app para o Lev conferir.</p>}
      {c.situacao === 'falta' && <p className="mt-2 text-sm text-zinc-600">Falta compra nesta fatura: veja abaixo as que estão perto do fechamento em outras faturas.</p>}
      {c.situacao === 'sobra' && <p className="mt-2 text-sm text-zinc-600">O Lev contou compra a mais: mande alguma para a fatura ao lado.</p>}

      <div className="mt-4 border-t border-zinc-100 pt-4">
        <FormTotalFatura key={`${contaId}-${c.mes}-${digitada?.total ?? 'x'}`} contaId={contaId} mes={c.mes} atual={digitada} sugestaoPluggy={sugestaoPluggy} />
      </div>

      <details className="mt-4 border-t border-zinc-100 pt-3" open={c.situacao === 'falta' || c.situacao === 'sobra'}>
        <summary className="flex min-h-11 cursor-pointer items-center text-base font-semibold text-lev-azul">Conferir compras</summary>
        <ConferenciaCompras mes={c.mes} compras={c.compras} vizinhas={c.vizinhas} />
      </details>
    </section>
  )
}
