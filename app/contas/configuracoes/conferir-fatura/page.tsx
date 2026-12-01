import type { Metadata } from 'next'
import { Suspense } from 'react'
import { ContasConferirFatura, type PedidoConferir } from '@/components/ContasConferirFatura'
import { EsqueletoContas } from '@/components/EsqueletoContas'

export const metadata: Metadata = { title: 'Conferir fatura | Lev' }

export default function PaginaConferirFatura({ searchParams }: { searchParams: PedidoConferir }) {
  return (
    <Suspense fallback={<EsqueletoContas />}>
      <ContasConferirFatura searchParams={searchParams} />
    </Suspense>
  )
}
