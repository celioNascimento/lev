import { ChevronRight } from 'lucide-react'
import { ConferenciaCompras } from '@/components/ConferenciaCompras'
import { FormTotalFatura } from '@/components/FormTotalFatura'
import type { ConferenciaFatura } from '@/lib/financas/fatura-exata'
import { formatarReais } from '@/lib/financas/formatar'

type Props = {
  conferencia: ConferenciaFatura
  contaId: string
  digitada: { total: number; fechamento: string | null; vencimento: string | null } | null
  sugestaoPluggy: number | null
  // Na tela própria da conferência ele já nasce aberto.
  aberto?: boolean
}

// Em uma linha, mesmo com o card fechado: se a conferência está em dia ou o que falta.
function resumo(c: ConferenciaFatura): { texto: string; atencao: boolean } {
  if (c.situacao === 'confere') return { texto: 'Confere', atencao: false }
  if (c.situacao === 'falta' && c.diferenca !== null) return { texto: `Faltam ${formatarReais(c.diferenca)}`, atencao: true }
  if (c.situacao === 'sobra' && c.diferenca !== null) return { texto: `Sobram ${formatarReais(-c.diferenca)}`, atencao: true }
  return { texto: 'Sem o total do app', atencao: false }
}

// Card próprio e retrátil: o total do app, as compras lidas pelo Lev e as que estão perto do fechamento.
// Começa aberto só quando falta ou sobra; o atalho "Conferir" (AcoesCartao) abre pelo id.
export function ConferirComApp({ conferencia: c, contaId, digitada, sugestaoPluggy, aberto = false }: Props) {
  const abrir = aberto || c.situacao === 'falta' || c.situacao === 'sobra'
  const r = resumo(c)

  return (
    <section aria-label="Conferir com o app do cartão" className="rounded-2xl bg-lev-card shadow-sm ring-1 ring-zinc-200">
      <details id="conferir" className="group scroll-mt-4" open={abrir}>
        <summary className="flex min-h-14 cursor-pointer list-none items-center justify-between gap-3 px-5 py-3 [&::-webkit-details-marker]:hidden">
          <span className="flex min-w-0 items-center gap-2">
            <ChevronRight aria-hidden size={20} className="shrink-0 text-lev-destaque transition-transform group-open:rotate-90" />
            <h2 className="text-xl font-medium text-zinc-900">Conferir com o app do cartão</h2>
          </span>
          <span className={`shrink-0 text-sm font-medium ${r.atencao ? 'text-amber-700' : 'text-zinc-600'}`}>{r.texto}</span>
        </summary>
        <div className="border-t border-zinc-100 px-5 pb-5 pt-3">
          <div className="flex flex-col gap-1">
            <dl className="flex flex-col gap-1 text-base">
              <div className="flex items-baseline justify-between gap-3">
                <dt className="text-zinc-700">Compras lidas pelo Lev</dt>
                <dd className="font-semibold text-zinc-900">{formatarReais(c.soma)}</dd>
              </div>
            </dl>
            {c.situacao === 'falta' && <p className="text-sm text-zinc-600">Falta compra nesta fatura: veja abaixo as que estão perto do fechamento em outras faturas.</p>}
            {c.situacao === 'sobra' && <p className="text-sm text-zinc-600">O Lev contou compra a mais: mande alguma para a fatura ao lado.</p>}
          </div>
          <div className="mt-3">
            <FormTotalFatura key={`${contaId}-${c.mes}-${digitada?.total ?? 'x'}`} contaId={contaId} mes={c.mes} atual={digitada} sugestaoPluggy={sugestaoPluggy} />
          </div>
          <ConferenciaCompras mes={c.mes} compras={c.compras} vizinhas={c.vizinhas} />
        </div>
      </details>
    </section>
  )
}
