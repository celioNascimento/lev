import type { Metadata } from 'next'
import { Suspense } from 'react'
import { ContasImportar } from '@/components/ContasImportar'
import { EsqueletoContas } from '@/components/EsqueletoContas'

export const metadata: Metadata = { title: 'Importar extratos | Lev' }

export default function PaginaImportar() {
  return (
    <Suspense fallback={<EsqueletoContas />}>
      <ContasImportar />
    </Suspense>
  )
}
