import type { Metadata } from 'next'
import { Suspense } from 'react'
import { EsqueletoContas } from '@/components/EsqueletoContas'
import { GestaoDaFamiliaServidor } from '@/components/GestaoDaFamiliaServidor'

export const metadata: Metadata = { title: 'Gerir a família | Lev' }

export default function PaginaFamilia() {
  return (
    <Suspense fallback={<EsqueletoContas />}>
      <GestaoDaFamiliaServidor />
    </Suspense>
  )
}
