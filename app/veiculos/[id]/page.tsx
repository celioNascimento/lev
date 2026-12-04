import type { Metadata } from 'next'
import { Suspense } from 'react'
import { EsqueletoContas } from '@/components/EsqueletoContas'
import { VeiculoDetalhe } from '@/components/VeiculoDetalhe'

export const metadata: Metadata = { title: 'Veículo | Lev' }

export default function PaginaVeiculo({ params }: { params: Promise<{ id: string }> }) {
  return (
    <div className="flex min-h-dvh flex-1 flex-col bg-lev-fundo">
      <Suspense fallback={<EsqueletoContas />}>
        <VeiculoDaRota params={params} />
      </Suspense>
    </div>
  )
}

async function VeiculoDaRota({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  return <VeiculoDetalhe id={id} />
}
