import type { Metadata } from 'next'
import { Suspense } from 'react'
import { ContasCategoria, type PedidoCategoria } from '@/components/ContasCategoria'
import { EsqueletoContas } from '@/components/EsqueletoContas'

export const metadata: Metadata = { title: 'Gastos da categoria | Lev' }

export default function PaginaCategoria({ searchParams }: { searchParams: PedidoCategoria }) {
  return (
    <Suspense fallback={<EsqueletoContas />}>
      <ContasCategoria searchParams={searchParams} />
    </Suspense>
  )
}
