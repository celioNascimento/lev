import type { Metadata } from 'next'
import { Suspense } from 'react'
import { ContasDoCartao } from '@/components/ContasDoCartao'
import type { PedidoContas } from '@/components/ContasDoMes'
import { EsqueletoContas } from '@/components/EsqueletoContas'

export const metadata: Metadata = { title: 'Cartão | Lev' }

export default function PaginaDoCartao({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: PedidoContas }) {
  return (
    <Suspense fallback={<EsqueletoContas variante="mes" />}>
      <CartaoDaRota params={params} searchParams={searchParams} />
    </Suspense>
  )
}

async function CartaoDaRota({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: PedidoContas }) {
  const { id } = await params
  return <ContasDoCartao id={id} searchParams={searchParams} />
}
