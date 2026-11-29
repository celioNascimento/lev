import type { Metadata } from 'next'
import { Suspense } from 'react'
import { ContasCartoes } from '@/components/ContasCartoes'
import { EsqueletoContas } from '@/components/EsqueletoContas'

export const metadata: Metadata = { title: 'Cartões | Lev' }

export default function PaginaCartoes() {
  return (
    <Suspense fallback={<EsqueletoContas />}>
      <ContasCartoes />
    </Suspense>
  )
}
