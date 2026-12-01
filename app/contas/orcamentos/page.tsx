import type { Metadata } from 'next'
import { Suspense } from 'react'
import { ContasOrcamentos } from '@/components/ContasOrcamentos'
import { EsqueletoContas } from '@/components/EsqueletoContas'

export const metadata: Metadata = { title: 'Orçamentos | Lev' }

export default function PaginaOrcamentos() {
  return (
    <Suspense fallback={<EsqueletoContas />}>
      <ContasOrcamentos />
    </Suspense>
  )
}
