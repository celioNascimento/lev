import type { Metadata } from 'next'
import { Suspense } from 'react'
import { EsqueletoContas } from '@/components/EsqueletoContas'
import { MeusDadosServidor } from '@/components/MeusDadosServidor'

export const metadata: Metadata = { title: 'Meus dados | Lev' }

export default function PaginaMeusDados() {
  return (
    <Suspense fallback={<EsqueletoContas />}>
      <MeusDadosServidor />
    </Suspense>
  )
}
