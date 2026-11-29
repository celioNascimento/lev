import { ConferenciaCompras } from '@/components/ConferenciaCompras'
import { FormTotalFatura } from '@/components/FormTotalFatura'
import { diaMes } from '@/lib/financas/fatura'
import type { ConferenciaFatura, StatusFatura } from '@/lib/financas/fatura-exata'
import { formatarReais } from '@/lib/financas/formatar'
import { rotuloMes } from '@/lib/financas/periodo'

export type LimiteCartao = { limite: number; usado: number; disponivel: number }
type Props = {
  nome: string
  conferencia: ConferenciaFatura
  contaId: string
  digitada: { total: number; fechamento: string | null; vencimento: string | null } | null
  sugestaoPluggy: number | null
  limite: LimiteCartao | null
}

export const STATUS_FATURA: Record<StatusFatura, { rotulo: string; classe: string }> = {
  aberta: { rotulo: 'Aberta', classe: 'bg-lev-azul/10 text-lev-azul' },
  fechada: { rotulo: 'Fechada', classe: 'bg-amber-100 text-amber-900' },
  paga: { rotulo: 'Paga', classe: 'bg-emerald-100 text-emerald-900' },
}

// O cartão como um todo: limite, datas e a fatura do mês. Conferir o total com o app fica recolhido.
export function CardCartao({ nome, conferencia: c, contaId, digitada, sugestaoPluggy, limite }: Props) {
  const mes = rotuloMes(c.mes).split(' de ')[0]
  const status = STATUS_FATURA[c.status]
  const percentual = limite ? Math.min(100, Math.max(0, Math.round((limite.usado / limite.limite) * 100))) : 0
  const valorFatura = c.totalApp ?? c.soma
  const abrir = c.situacao === 'falta' || c.situacao === 'sobra'

  return (
    <section aria-label={`Cartão ${nome}`} className="rounded-2xl bg-white p-5 shadow-sm ring-1 ring-zinc-200">
      <h2 className="text-xl font-medium text-zinc-900">{nome}</h2>

      {limite && (
        <>
          <dl className="mt-4 grid grid-cols-3 gap-2 text-base">
            <div>
              <dt className="text-sm text-zinc-600">Limite</dt>
              <dd className="font-semibold text-zinc-900">{formatarReais(limite.limite)}</dd>
            </div>
            <div className="text-center">
              <dt className="text-sm text-zinc-600">Usado</dt>
              <dd className="font-semibold text-zinc-900">{formatarReais(limite.usado)}</dd>
            </div>
            <div className="text-right">
              <dt className="text-sm text-zinc-600">Disponível</dt>
              <dd className="font-semibold text-lev-verde">{formatarReais(limite.disponivel)}</dd>
            </div>
          </dl>
          <div role="img" aria-label={`${percentual}% do limite usado`} className="mt-3 flex h-3 items-center overflow-hidden rounded-full bg-zinc-100">
            <div className="h-3 rounded-full bg-lev-azul" style={{ width: `${percentual}%` }} />
          </div>
          <p className="mt-1 text-right text-sm text-zinc-600">{percentual}% do limite</p>
        </>
      )}

      <dl className="mt-4 grid grid-cols-2 gap-2 border-t border-zinc-100 pt-4 text-base">
        <div>
          <dt className="text-sm text-zinc-600">Fecha em</dt>
          <dd className="font-semibold text-zinc-900">{diaMes(c.fechamento)}</dd>
        </div>
        <div className="text-right">
          <dt className="text-sm text-zinc-600">Vence em</dt>
          <dd className="font-semibold text-zinc-900">{diaMes(c.vencimento)}</dd>
        </div>
      </dl>

      <div className="mt-4 flex items-baseline justify-between gap-3 border-t border-zinc-100 pt-4">
        <span className="text-base text-zinc-700">Fatura de {mes}</span>
        <span className="text-2xl font-medium text-zinc-900">{formatarReais(valorFatura)}</span>
      </div>
      <p className="mt-1 text-sm text-zinc-600">{c.totalApp === null ? 'Soma das compras que o Lev leu. Digite o total do app para conferir.' : 'Total digitado do app do cartão.'}</p>
      <div className="mt-3 flex flex-wrap items-center gap-2">
        <span className={`rounded-full px-3 py-1 text-sm font-medium ${status.classe}`}>{status.rotulo}</span>
        {c.diferenca !== null && (
          <span className={`rounded-full px-3 py-1 text-sm font-medium ${c.situacao === 'confere' ? 'bg-emerald-100 text-emerald-900' : 'bg-red-50 text-lev-vermelho'}`}>
            {c.situacao === 'confere' ? 'Confere com as compras' : c.situacao === 'falta' ? `Faltam ${formatarReais(c.diferenca)} no Lev` : `Sobram ${formatarReais(-c.diferenca)} no Lev`}
          </span>
        )}
      </div>

      <details className="mt-4 border-t border-zinc-100 pt-3" open={abrir}>
        <summary className="flex min-h-11 cursor-pointer items-center text-base font-semibold text-lev-azul">Conferir com o app do cartão</summary>
        <div className="mt-2 flex flex-col gap-1">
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
      </details>
    </section>
  )
}
