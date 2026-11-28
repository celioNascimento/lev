import type { Metadata } from 'next'
import { Suspense } from 'react'
import { ContasDoCartao } from '@/components/ContasDoCartao'
import type { PedidoContas } from '@/components/ContasDoMes'
import { EsqueletoContas } from '@/components/EsqueletoContas'

export const metadata: Metadata = { title: 'Cartão | Lev' }

export default function PaginaCartao({ searchParams }: { searchParams: PedidoContas }) {
  return (
    <Suspense fallback={<EsqueletoContas />}>
      <ContasDoCartao searchParams={searchParams} />
    </Suspense>
  )
}
