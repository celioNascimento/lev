import type { Metadata } from 'next'
import { Suspense } from 'react'
import { EsqueletoContas } from '@/components/EsqueletoContas'
import { PersonalizarInicio } from '@/components/PersonalizarInicio'

export const metadata: Metadata = { title: 'Personalizar a tela inicial | Lev' }

export default function PaginaPersonalizar() {
  return (
    <Suspense fallback={<EsqueletoContas />}>
      <PersonalizarInicio />
    </Suspense>
  )
}
