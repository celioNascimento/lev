import type { Metadata } from 'next'
import { Suspense } from 'react'
import { ContasTag } from '@/components/ContasTag'
import { EsqueletoContas } from '@/components/EsqueletoContas'

export const metadata: Metadata = { title: 'Tag | Lev' }

export default function PaginaTag({ params }: { params: Promise<{ id: string }> }) {
  return (
    <Suspense fallback={<EsqueletoContas />}>
      <TagDaRota params={params} />
    </Suspense>
  )
}

async function TagDaRota({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  return <ContasTag id={id} />
}
