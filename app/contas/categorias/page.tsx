import type { Metadata } from 'next'
import { Suspense } from 'react'
import { ContasCategorias } from '@/components/ContasCategorias'
import { EsqueletoContas } from '@/components/EsqueletoContas'

export const metadata: Metadata = { title: 'Categorias' }

export default function PaginaCategorias() {
  return (
    <Suspense fallback={<EsqueletoContas />}>
      <ContasCategorias />
    </Suspense>
  )
}
