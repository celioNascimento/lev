import type { Metadata } from 'next'
import { Suspense } from 'react'
import { ContasDoMes, type PedidoContas } from '@/components/ContasDoMes'
import { EsqueletoContas } from '@/components/EsqueletoContas'

export const metadata: Metadata = { title: 'Como está o mês | Lev' }

export default function PaginaContas({ searchParams }: { searchParams: PedidoContas }) {
  // A sessão e o mês escolhido são lidos no pedido, por isso ficam atrás do Suspense.
  return (
    <Suspense fallback={<EsqueletoContas variante="mes" />}>
      <ContasDoMes searchParams={searchParams} />
    </Suspense>
  )
}
