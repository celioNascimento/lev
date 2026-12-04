import type { Metadata } from 'next'
import { Suspense } from 'react'
import { ContasAPagar } from '@/components/ContasAPagar'
import type { PedidoContas } from '@/components/ContasDoMes'
import { EsqueletoContas } from '@/components/EsqueletoContas'

export const metadata: Metadata = { title: 'Contas a pagar | Lev' }

export default function PaginaContasAPagar({ searchParams }: { searchParams: PedidoContas }) {
  return (
    <Suspense fallback={<EsqueletoContas variante="mes" />}>
      <ContasAPagar searchParams={searchParams} />
    </Suspense>
  )
}
