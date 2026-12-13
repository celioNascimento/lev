import type { Metadata } from 'next'
import { Suspense } from 'react'
import { AvisosNoCelularServidor } from '@/components/AvisosNoCelularServidor'
import { EsqueletoContas } from '@/components/EsqueletoContas'

export const metadata: Metadata = { title: 'Avisos no celular', robots: { index: false, follow: false } }

export default function PaginaAvisosNoCelular() {
  return (
    <Suspense fallback={<EsqueletoContas />}>
      <AvisosNoCelularServidor />
    </Suspense>
  )
}
