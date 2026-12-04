import type { Metadata } from 'next'
import { Suspense } from 'react'
import { AgendaDoQuadro } from '@/components/AgendaDoQuadro'
import { EsqueletoContas } from '@/components/EsqueletoContas'

export const metadata: Metadata = { title: 'Quadro da família | Lev' }

export default function PaginaQuadro() {
  // A sessão é lida no pedido, por isso fica atrás do Suspense.
  return (
    <Suspense fallback={<EsqueletoContas />}>
      <AgendaDoQuadro />
    </Suspense>
  )
}
