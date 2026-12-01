import Link from 'next/link'
import { CabecalhoModulo } from '@/components/CabecalhoModulo'
import { ConferirComApp } from '@/components/ConferirComApp'
import { FaixaFaturas, type ResumoFatura } from '@/components/FaixaFaturas'
import type { ConferenciaFatura } from '@/lib/financas/fatura-exata'
import { ROTAS_CONFIG } from '@/lib/configuracoes'

type Props = {
  cartaoId: string
  nome: string
  conferencia: ConferenciaFatura
  digitada: { total: number; fechamento: string | null; vencimento: string | null } | null
  sugestaoPluggy: number | null
  faturas: ResumoFatura[]
}

// A conferência de uma fatura com o total do app, numa tela só dela (em Configurações). A faixa troca o mês.
export function PainelConferirFatura({ cartaoId, nome, conferencia, digitada, sugestaoPluggy, faturas }: Props) {
  return (
    <>
      <CabecalhoModulo rotulo="Conferir fatura com o app" voltar={{ href: ROTAS_CONFIG.inicio, rotulo: 'Configurações' }} />
      <main className="mx-auto mt-4 flex w-full max-w-2xl flex-col gap-4 px-5">
        <p className="rounded-2xl bg-lev-card px-5 py-3 text-base text-zinc-700 shadow-sm ring-1 ring-zinc-200">
          Cartão <strong className="text-zinc-900">{nome}</strong>. Digite o total que o app mostra e acerte as compras que ficaram em outra fatura.
        </p>
        <FaixaFaturas faturas={faturas} ativo={conferencia.mes} rota={ROTAS_CONFIG.conferirFatura} consulta={`cartao=${cartaoId}`} />
        <ConferirComApp conferencia={conferencia} contaId={cartaoId} digitada={digitada} sugestaoPluggy={sugestaoPluggy} aberto />
        <Link href={`/contas/cartao/${cartaoId}?mes=${conferencia.mes}`} className="flex min-h-12 items-center justify-between rounded-2xl bg-lev-card px-5 text-base font-semibold text-lev-destaque shadow-sm ring-1 ring-zinc-200">
          Ver as compras do cartão
          <span aria-hidden>›</span>
        </Link>
      </main>
    </>
  )
}
