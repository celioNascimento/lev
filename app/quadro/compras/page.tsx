import type { Metadata } from 'next'
import { Suspense } from 'react'
import { EsqueletoContas } from '@/components/EsqueletoContas'
import { QuadroDaFamilia } from '@/components/QuadroDaFamilia'

export const metadata: Metadata = { title: 'Lista de compras | Lev' }

export default function PaginaCompras() {
  return (
    <Suspense fallback={<EsqueletoContas />}>
      <QuadroDaFamilia />
    </Suspense>
  )
}
