import type { Metadata } from 'next'
import { Suspense } from 'react'
import { ContasConfigCartao } from '@/components/ContasConfigCartao'
import { EsqueletoContas } from '@/components/EsqueletoContas'

export const metadata: Metadata = { title: 'Cartão | Lev' }

export default function PaginaConfigCartao() {
  return (
    <Suspense fallback={<EsqueletoContas />}>
      <ContasConfigCartao />
    </Suspense>
  )
}
