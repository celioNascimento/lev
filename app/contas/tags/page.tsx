import type { Metadata } from 'next'
import { Suspense } from 'react'
import { ContasTags } from '@/components/ContasTags'
import { EsqueletoContas } from '@/components/EsqueletoContas'

export const metadata: Metadata = { title: 'Tags | Lev' }

export default function PaginaTags() {
  return (
    <Suspense fallback={<EsqueletoContas />}>
      <ContasTags />
    </Suspense>
  )
}
