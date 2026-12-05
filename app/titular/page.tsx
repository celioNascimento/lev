import type { Metadata } from 'next'
import { Suspense } from 'react'
import { EsqueletoContas } from '@/components/EsqueletoContas'
import { TitularServidor } from '@/components/TitularServidor'

export const metadata: Metadata = { title: 'Pedidos sobre meus dados | Lev', robots: { index: false, follow: false } }

export default function PaginaTitular() {
  return (
    <Suspense fallback={<EsqueletoContas />}>
      <TitularServidor />
    </Suspense>
  )
}
