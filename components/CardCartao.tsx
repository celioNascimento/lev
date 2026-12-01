import type { ConferenciaFatura } from '@/lib/financas/fatura-exata'
import { RegistrarPagamento } from '@/components/RegistrarPagamento'
import { ResumoCartao, type LimiteCartao } from '@/components/ResumoCartao'
type Props = {
  nome: string
  conferencia: ConferenciaFatura
  contaId: string
  sugestaoPluggy: number | null
  limite: LimiteCartao | null
  // Dia de hoje (AAAA-MM-DD, do servidor) e o pagamento marcado à mão: ligam o "Registrar pagamento".
  hoje?: string
  pagaEm?: string | null
}

// O cartão como um todo: limite, datas e a fatura do mês. A conferência com o app é outro card (ConferirComApp).
export function CardCartao({ nome, conferencia: c, contaId, sugestaoPluggy, limite, hoje, pagaEm = null }: Props) {
  return (
    <section aria-label={`Cartão ${nome}`} className="rounded-2xl bg-lev-card p-4 shadow-sm ring-1 ring-zinc-200">
      <ResumoCartao
        nome={nome}
        conferencia={c}
        limite={limite}
        banco={sugestaoPluggy}
        acao={hoje ? <RegistrarPagamento key={`${contaId}-${c.mes}-${pagaEm ?? 'x'}`} contaId={contaId} mes={c.mes} hoje={hoje} pagaEm={pagaEm} pagaNoBanco={c.status === 'paga'} /> : null}
      />
    </section>
  )
}
