import type { Metadata } from 'next'
import { Suspense } from 'react'
import { ContasExtrato, type PedidoExtrato } from '@/components/ContasExtrato'
import { EsqueletoContas } from '@/components/EsqueletoContas'

export const metadata: Metadata = { title: 'Extrato | Lev' }

export default function PaginaExtrato({ searchParams }: { searchParams: PedidoExtrato }) {
  return (
    <Suspense fallback={<EsqueletoContas />}>
      <ContasExtrato searchParams={searchParams} />
    </Suspense>
  )
}
