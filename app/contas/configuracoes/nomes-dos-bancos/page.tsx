import type { Metadata } from 'next'
import { Suspense } from 'react'
import { ContasNomesBancos } from '@/components/ContasNomesBancos'
import { EsqueletoContas } from '@/components/EsqueletoContas'

export const metadata: Metadata = { title: 'Nomes dos bancos | Lev' }

export default function PaginaNomesBancos() {
  return (
    <Suspense fallback={<EsqueletoContas />}>
      <ContasNomesBancos />
    </Suspense>
  )
}
