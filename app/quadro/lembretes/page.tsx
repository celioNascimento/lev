import type { Metadata } from 'next'
import { Suspense } from 'react'
import { EsqueletoContas } from '@/components/EsqueletoContas'
import { LembretesDoQuadro } from '@/components/LembretesDoQuadro'

export const metadata: Metadata = { title: 'Lembretes | Lev' }

export default function PaginaLembretes() {
  return (
    <Suspense fallback={<EsqueletoContas />}>
      <LembretesDoQuadro />
    </Suspense>
  )
}
