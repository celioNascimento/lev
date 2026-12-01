import Link from 'next/link'
import { CabecalhoModulo } from '@/components/CabecalhoModulo'
import { ConferenciaCompras } from '@/components/ConferenciaCompras'
import { ConferirComApp } from '@/components/ConferirComApp'
import type { ConferenciaFatura } from '@/lib/financas/fatura-exata'
import { ROTAS_CONFIG } from '@/lib/configuracoes'

type Props = {
  cartaoId: string
  nome: string
  conferencia: ConferenciaFatura
  digitada: { total: number; fechamento: string | null; vencimento: string | null } | null
  sugestaoPluggy: number | null
  // A fatura aberta do cartão: é o último mês que se pode abrir e o "Hoje" da troca de mês.
  mesAberta: string
}

// A conferência de uma fatura com o total do app, numa tela só dela (em Configurações). O mês se troca na barra; o total e as compras ficam em cards separados.
export function PainelConferirFatura({ cartaoId, nome, conferencia, digitada, sugestaoPluggy, mesAberta }: Props) {
  return (
    <>
      <CabecalhoModulo
        rotulo="Conferir fatura com o app"
        mesAbaixo
        mes={{ atual: conferencia.mes, hoje: mesAberta, rota: ROTAS_CONFIG.conferirFatura, consulta: `cartao=${cartaoId}`, limite: mesAberta }}
      />
      <main className="mx-auto mt-4 flex w-full max-w-2xl flex-col gap-4 px-5 pb-10">
        <p className="rounded-2xl bg-lev-card px-5 py-3 text-base text-zinc-700 shadow-sm ring-1 ring-zinc-200">
          Cartão <strong className="text-zinc-900">{nome}</strong>. Digite o total que o app mostra e acerte as compras que ficaram em outra fatura.
        </p>
        <ConferirComApp conferencia={conferencia} contaId={cartaoId} digitada={digitada} sugestaoPluggy={sugestaoPluggy} />
        <ConferenciaCompras mes={conferencia.mes} compras={conferencia.compras} vizinhas={conferencia.vizinhas} />
        <Link href={`/contas/cartao/${cartaoId}?mes=${conferencia.mes}`} className="flex min-h-12 items-center justify-between rounded-2xl bg-lev-card px-5 text-base font-semibold text-lev-destaque shadow-sm ring-1 ring-zinc-200">
          Ver as compras do cartão
          <span aria-hidden>›</span>
        </Link>
      </main>
    </>
  )
}
