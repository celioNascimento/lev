import type { Metadata } from 'next'
import { Suspense } from 'react'
import { ContasEspacosDasContas } from '@/components/ContasEspacosDasContas'
import { EsqueletoContas } from '@/components/EsqueletoContas'

export const metadata: Metadata = { title: 'Espaço de cada conta' }

export default function PaginaEspacoDasContas() {
  return (
    <Suspense fallback={<EsqueletoContas />}>
      <ContasEspacosDasContas />
    </Suspense>
  )
}
