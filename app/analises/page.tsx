import type { Metadata } from 'next'
import { Suspense } from 'react'
import { EsqueletoContas } from '@/components/EsqueletoContas'
import { TelaAnalises } from '@/components/TelaAnalises'

export const metadata: Metadata = { title: 'Análises' }

export default function PaginaAnalises() {
  return (
    <Suspense fallback={<EsqueletoContas />}>
      <TelaAnalises />
    </Suspense>
  )
}
