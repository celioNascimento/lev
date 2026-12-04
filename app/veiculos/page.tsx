import type { Metadata } from 'next'
import { Suspense } from 'react'
import { EsqueletoContas } from '@/components/EsqueletoContas'
import { VeiculosLista } from '@/components/VeiculosLista'

export const metadata: Metadata = { title: 'Veículos | Lev' }

export default function PaginaVeiculos({ searchParams }: { searchParams: Promise<{ novo?: string }> }) {
  // A sessão é lida no pedido, por isso fica atrás do Suspense.
  return (
    <div className="flex min-h-dvh flex-1 flex-col bg-lev-fundo">
      <Suspense fallback={<EsqueletoContas />}>
        <ListaDaRota searchParams={searchParams} />
      </Suspense>
    </div>
  )
}

// `?novo=1` (vem do ⋮ "Novo veículo") abre a lista com o formulário já aberto.
async function ListaDaRota({ searchParams }: { searchParams: Promise<{ novo?: string }> }) {
  const { novo } = await searchParams
  return <VeiculosLista abrirNovo={novo === '1'} />
}
