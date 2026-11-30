import type { Metadata } from 'next'
import { Suspense } from 'react'
import { EsqueletoContas } from '@/components/EsqueletoContas'
import { ProjetoDetalhe } from '@/components/ProjetoDetalhe'

export const metadata: Metadata = { title: 'Projeto | Lev' }

export default function PaginaProjeto({ params }: { params: Promise<{ id: string }> }) {
  return (
    <div className="flex min-h-dvh flex-1 flex-col bg-lev-fundo">
      <Suspense fallback={<EsqueletoContas />}>
        <ProjetoDaRota params={params} />
      </Suspense>
    </div>
  )
}

async function ProjetoDaRota({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  return <ProjetoDetalhe id={id} />
}
