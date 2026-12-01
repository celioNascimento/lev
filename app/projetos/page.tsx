import type { Metadata } from 'next'
import { Suspense } from 'react'
import { EsqueletoContas } from '@/components/EsqueletoContas'
import { ProjetosLista } from '@/components/ProjetosLista'

export const metadata: Metadata = { title: 'Projetos | Lev' }

export default function PaginaProjetos({ searchParams }: { searchParams: Promise<{ novo?: string }> }) {
  // A sessão é lida no pedido, por isso fica atrás do Suspense.
  return (
    <div className="flex min-h-dvh flex-1 flex-col bg-lev-fundo">
      <Suspense fallback={<EsqueletoContas />}>
        <ListaDaRota searchParams={searchParams} />
      </Suspense>
    </div>
  )
}

// `?novo=1` (vem do ⋮ "Novo projeto") abre a lista com o formulário já aberto.
async function ListaDaRota({ searchParams }: { searchParams: Promise<{ novo?: string }> }) {
  const { novo } = await searchParams
  return <ProjetosLista abrirNovo={novo === '1'} />
}
