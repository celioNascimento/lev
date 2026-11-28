import type { Metadata } from 'next'
import { Suspense } from 'react'
import { ContasLancamento } from '@/components/ContasLancamento'
import { EsqueletoContas } from '@/components/EsqueletoContas'

export const metadata: Metadata = { title: 'Lançar à mão | Lev' }

export default function PaginaLancamento() {
  return (
    <Suspense fallback={<EsqueletoContas />}>
      <ContasLancamento />
    </Suspense>
  )
}
