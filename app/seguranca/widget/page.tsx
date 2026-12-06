import type { Metadata } from 'next'
import { Suspense } from 'react'
import { AparelhosDoWidgetServidor } from '@/components/AparelhosDoWidgetServidor'
import { EsqueletoContas } from '@/components/EsqueletoContas'

export const metadata: Metadata = { title: 'Aparelhos do widget', robots: { index: false, follow: false } }

export default function PaginaAparelhosDoWidget() {
  return (
    <Suspense fallback={<EsqueletoContas />}>
      <AparelhosDoWidgetServidor />
    </Suspense>
  )
}
