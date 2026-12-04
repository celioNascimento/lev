import type { Metadata } from 'next'
import { Suspense } from 'react'
import { ContasConferencia } from '@/components/ContasConferencia'
import { EsqueletoContas } from '@/components/EsqueletoContas'

export const metadata: Metadata = { title: 'Conferência | Lev' }

export default function PaginaConferencia() {
  return (
    <Suspense fallback={<EsqueletoContas />}>
      <ContasConferencia />
    </Suspense>
  )
}
