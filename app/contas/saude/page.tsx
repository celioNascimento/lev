import type { Metadata } from 'next'
import { Suspense } from 'react'
import { ContasSaude } from '@/components/ContasSaude'
import { EsqueletoContas } from '@/components/EsqueletoContas'

export const metadata: Metadata = { title: 'Saúde financeira | Lev' }

export default function PaginaSaude() {
  return (
    <Suspense fallback={<EsqueletoContas variante="mes" />}>
      <ContasSaude />
    </Suspense>
  )
}
