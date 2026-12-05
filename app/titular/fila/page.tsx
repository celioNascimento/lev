import type { Metadata } from 'next'
import { Suspense } from 'react'
import { EsqueletoContas } from '@/components/EsqueletoContas'
import { FilaTitularServidor } from '@/components/FilaTitularServidor'

export const metadata: Metadata = { title: 'Fila de pedidos | Lev', robots: { index: false, follow: false } }

export default function PaginaFilaTitular() {
  return (
    <Suspense fallback={<EsqueletoContas />}>
      <FilaTitularServidor />
    </Suspense>
  )
}
