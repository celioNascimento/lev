import type { Metadata } from 'next'
import { Suspense } from 'react'
import { EsqueletoContas } from '@/components/EsqueletoContas'
import { MuseConfigServidor } from '@/components/MuseConfigServidor'

export const metadata: Metadata = { title: 'Muse (agente da Meta)', robots: { index: false, follow: false } }

export default function PaginaMuse() {
  return (
    <Suspense fallback={<EsqueletoContas />}>
      <MuseConfigServidor tela="inicio" />
    </Suspense>
  )
}
