import type { Metadata } from 'next'
import { Suspense } from 'react'
import { EsqueletoContas } from '@/components/EsqueletoContas'
import { MuseConfigServidor } from '@/components/MuseConfigServidor'

export const metadata: Metadata = { title: 'O que o Muse pode ver', robots: { index: false, follow: false } }

export default function PaginaOQueOMuseVe() {
  return (
    <Suspense fallback={<EsqueletoContas />}>
      <MuseConfigServidor tela="o-que-ve" />
    </Suspense>
  )
}
