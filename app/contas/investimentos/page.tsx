import type { Metadata } from 'next'
import { Suspense } from 'react'
import { ContasInvestimentos } from '@/components/ContasInvestimentos'
import { EsqueletoContas } from '@/components/EsqueletoContas'

export const metadata: Metadata = { title: 'Investimentos' }

export default function PaginaInvestimentos() {
  return (
    <Suspense fallback={<EsqueletoContas variante="investimentos" />}>
      <ContasInvestimentos />
    </Suspense>
  )
}
