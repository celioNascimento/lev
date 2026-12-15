import type { Metadata } from 'next'
import { Suspense } from 'react'
import { EsqueletoContas } from '@/components/EsqueletoContas'
import { MuseConfigServidor } from '@/components/MuseConfigServidor'

export const metadata: Metadata = { title: 'Gerar chave do Muse', robots: { index: false, follow: false } }

export default function PaginaNovaChaveDoMuse() {
  return (
    <Suspense fallback={<EsqueletoContas />}>
      <MuseConfigServidor tela="nova-chave" />
    </Suspense>
  )
}
