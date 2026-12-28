import type { Metadata } from 'next'
import { Suspense } from 'react'
import { AplicativosConectadosServidor } from '@/components/AplicativosConectadosServidor'
import { EsqueletoContas } from '@/components/EsqueletoContas'

export const metadata: Metadata = { title: 'Aplicativos conectados', robots: { index: false, follow: false } }

export default function PaginaAplicativosConectados() {
  return (
    <Suspense fallback={<EsqueletoContas />}>
      <AplicativosConectadosServidor />
    </Suspense>
  )
}
