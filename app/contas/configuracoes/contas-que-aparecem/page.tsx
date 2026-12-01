import type { Metadata } from 'next'
import { Suspense } from 'react'
import { ContasQueAparecem } from '@/components/ContasQueAparecem'
import { EsqueletoContas } from '@/components/EsqueletoContas'

export const metadata: Metadata = { title: 'Contas que aparecem | Lev' }

export default function PaginaContasQueAparecem() {
  return (
    <Suspense fallback={<EsqueletoContas />}>
      <ContasQueAparecem />
    </Suspense>
  )
}
