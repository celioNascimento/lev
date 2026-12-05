import { FormTotalFatura } from '@/components/FormTotalFatura'
import type { ConferenciaFatura } from '@/lib/financas/fatura-exata'
import { formatarReais } from '@/lib/financas/formatar'

type Props = {
  conferencia: ConferenciaFatura
  contaId: string
  digitada: { total: number; fechamento: string | null; vencimento: string | null } | null
  sugestaoPluggy: number | null
}

// Em uma linha: se a conferência está em dia ou o que falta.
function resumo(c: ConferenciaFatura): { texto: string; atencao: boolean } {
  if (c.situacao === 'confere') return { texto: 'Confere', atencao: false }
  if (c.situacao === 'falta' && c.diferenca !== null) return { texto: `Faltam ${formatarReais(c.diferenca)}`, atencao: true }
  if (c.situacao === 'sobra' && c.diferenca !== null) return { texto: `Sobram ${formatarReais(-c.diferenca)}`, atencao: true }
  return { texto: 'Sem o total do app', atencao: false }
}

// Card do total: o que o app do cartão mostra, o que o Levia leu e a diferença. As compras ficam nos cards ao lado (ConferenciaCompras).
export function ConferirComApp({ conferencia: c, contaId, digitada, sugestaoPluggy }: Props) {
  const r = resumo(c)
  return (
    <section aria-label="Conferir com o app do cartão" className="rounded-2xl bg-lev-card p-5 shadow-sm ring-1 ring-zinc-200">
      <div className="flex items-baseline justify-between gap-3">
        <h2 className="text-xl font-medium text-zinc-900">Conferir com o app do cartão</h2>
        <span className={`shrink-0 text-sm font-medium ${r.atencao ? 'text-amber-700' : 'text-zinc-600'}`}>{r.texto}</span>
      </div>
      <dl className="mt-3 text-base">
        <div className="flex items-baseline justify-between gap-3">
          <dt className="text-zinc-700">Compras lidas pelo Levia</dt>
          <dd className="font-semibold tabular-nums text-zinc-900">{formatarReais(c.soma)}</dd>
        </div>
      </dl>
      {c.situacao === 'falta' && <p className="mt-1 text-sm text-zinc-600">Falta compra nesta fatura: veja abaixo as que estão perto do fechamento em outras faturas.</p>}
      {c.situacao === 'sobra' && <p className="mt-1 text-sm text-zinc-600">O Levia contou compra a mais: mande alguma para a fatura ao lado.</p>}
      <div className="mt-3">
        <FormTotalFatura key={`${contaId}-${c.mes}-${digitada?.total ?? 'x'}`} contaId={contaId} mes={c.mes} atual={digitada} sugestaoPluggy={sugestaoPluggy} />
      </div>
    </section>
  )
}
