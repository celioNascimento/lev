import type { Metadata } from 'next'
import { Suspense } from 'react'
import { ContasConfiguracoes } from '@/components/ContasConfiguracoes'
import { EsqueletoContas } from '@/components/EsqueletoContas'

export const metadata: Metadata = { title: 'Configurações | Lev' }

export default function PaginaConfiguracoes() {
  return (
    <Suspense fallback={<EsqueletoContas />}>
      <ContasConfiguracoes />
    </Suspense>
  )
}
