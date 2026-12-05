import type { Metadata } from 'next'
import { Suspense } from 'react'
import { EsqueletoContas } from '@/components/EsqueletoContas'
import { ExcluirContaServidor } from '@/components/ExcluirContaServidor'

export const metadata: Metadata = { title: 'Excluir minha conta | Lev', robots: { index: false, follow: false } }

export default function PaginaExcluirConta() {
  return (
    <Suspense fallback={<EsqueletoContas />}>
      <ExcluirContaServidor />
    </Suspense>
  )
}
