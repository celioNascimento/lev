import type { Metadata } from 'next'
import { Suspense } from 'react'
import { EsqueletoContas } from '@/components/EsqueletoContas'
import { ProjetosLista } from '@/components/ProjetosLista'

export const metadata: Metadata = { title: 'Projetos | Lev' }

export default function PaginaProjetos() {
  // A sessão é lida no pedido, por isso fica atrás do Suspense.
  return (
    <div className="flex min-h-dvh flex-1 flex-col bg-lev-fundo">
      <Suspense fallback={<EsqueletoContas />}>
        <ProjetosLista />
      </Suspense>
    </div>
  )
}
