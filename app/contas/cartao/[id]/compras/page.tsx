import type { Metadata } from 'next'
import { Suspense } from 'react'
import { ContasDoCartao } from '@/components/ContasDoCartao'
import type { PedidoContas } from '@/components/ContasDoMes'
import { EsqueletoContas } from '@/components/EsqueletoContas'

export const metadata: Metadata = { title: 'Compras do cartão' }

// A tela própria das compras da fatura: total, filtro por categoria e a lista por dia, com a edição de cada compra.
export default function PaginaComprasDoCartao({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: PedidoContas }) {
  return (
    <Suspense fallback={<EsqueletoContas variante="mes" />}>
      <ComprasDaRota params={params} searchParams={searchParams} />
    </Suspense>
  )
}

async function ComprasDaRota({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: PedidoContas }) {
  const { id } = await params
  return <ContasDoCartao id={id} searchParams={searchParams} tela="compras" />
}
