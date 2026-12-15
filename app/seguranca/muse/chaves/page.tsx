import type { Metadata } from 'next'
import { Suspense } from 'react'
import { EsqueletoContas } from '@/components/EsqueletoContas'
import { MuseConfigServidor } from '@/components/MuseConfigServidor'

export const metadata: Metadata = { title: 'Minhas chaves do Muse', robots: { index: false, follow: false } }

export default function PaginaChavesDoMuse() {
  return (
    <Suspense fallback={<EsqueletoContas />}>
      <MuseConfigServidor tela="chaves" />
    </Suspense>
  )
}
