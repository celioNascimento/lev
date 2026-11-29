import { ConferenciaCompras } from '@/components/ConferenciaCompras'
import { FormTotalFatura } from '@/components/FormTotalFatura'
import type { ConferenciaFatura } from '@/lib/financas/fatura-exata'
import { formatarReais } from '@/lib/financas/formatar'
import { RegistrarPagamento } from '@/components/RegistrarPagamento'
import { ResumoCartao, type LimiteCartao } from '@/components/ResumoCartao'
type Props = {
  nome: string
  conferencia: ConferenciaFatura
  contaId: string
  digitada: { total: number; fechamento: string | null; vencimento: string | null } | null
  sugestaoPluggy: number | null
  limite: LimiteCartao | null
  // Dia de hoje (AAAA-MM-DD, do servidor) e o pagamento marcado à mão: ligam o "Registrar pagamento".
  hoje?: string
  pagaEm?: string | null
}

// O cartão como um todo: limite, datas e a fatura do mês. Conferir o total com o app fica recolhido.
export function CardCartao({ nome, conferencia: c, contaId, digitada, sugestaoPluggy, limite, hoje, pagaEm = null }: Props) {
  const abrir = c.situacao === 'falta' || c.situacao === 'sobra'

  return (
    <section aria-label={`Cartão ${nome}`} className="rounded-2xl bg-white p-5 shadow-sm ring-1 ring-zinc-200">
      <ResumoCartao
        nome={nome}
        conferencia={c}
        limite={limite}
        banco={sugestaoPluggy}
        acao={hoje ? <RegistrarPagamento key={`${contaId}-${c.mes}-${pagaEm ?? 'x'}`} contaId={contaId} mes={c.mes} hoje={hoje} pagaEm={pagaEm} pagaNoBanco={c.status === 'paga'} /> : null}
      />

      <details id="conferir" className="mt-4 scroll-mt-4 border-t border-zinc-100 pt-3" open={abrir}>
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
