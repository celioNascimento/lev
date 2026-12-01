import type { Metadata } from 'next'
import { Suspense } from 'react'
import { ContasCartoes } from '@/components/ContasCartoes'
import type { PedidoContas } from '@/components/ContasDoMes'
import { EsqueletoContas } from '@/components/EsqueletoContas'

export const metadata: Metadata = { title: 'Cartões | Lev' }

export default function PaginaCartoes({ searchParams }: { searchParams: PedidoContas }) {
  return (
    <Suspense fallback={<EsqueletoContas variante="mes" />}>
      <ContasCartoes searchParams={searchParams} />
    </Suspense>
  )
}
