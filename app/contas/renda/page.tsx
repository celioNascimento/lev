import type { Metadata } from 'next'
import { Suspense } from 'react'
import { ContasRenda, type PedidoRenda } from '@/components/ContasRenda'
import { EsqueletoContas } from '@/components/EsqueletoContas'

export const metadata: Metadata = { title: 'Entradas da categoria | Lev' }

export default function PaginaRenda({ searchParams }: { searchParams: PedidoRenda }) {
  return (
    <Suspense fallback={<EsqueletoContas />}>
      <ContasRenda searchParams={searchParams} />
    </Suspense>
  )
}
