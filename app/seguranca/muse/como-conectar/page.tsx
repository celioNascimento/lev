import type { Metadata } from 'next'
import { Suspense } from 'react'
import { EsqueletoContas } from '@/components/EsqueletoContas'
import { MuseConfigServidor } from '@/components/MuseConfigServidor'

export const metadata: Metadata = { title: 'Como conectar o Muse', robots: { index: false, follow: false } }

export default function PaginaComoConectarMuse() {
  return (
    <Suspense fallback={<EsqueletoContas />}>
      <MuseConfigServidor tela="como-conectar" />
    </Suspense>
  )
}
