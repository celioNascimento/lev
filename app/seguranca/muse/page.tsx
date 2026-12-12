import type { Metadata } from 'next'
import { Suspense } from 'react'
import { ChavesDoMuseServidor } from '@/components/ChavesDoMuseServidor'
import { EsqueletoContas } from '@/components/EsqueletoContas'

export const metadata: Metadata = { title: 'Muse (agente da Meta)', robots: { index: false, follow: false } }

export default function PaginaMuse() {
  return (
    <Suspense fallback={<EsqueletoContas />}>
      <ChavesDoMuseServidor />
    </Suspense>
  )
}
