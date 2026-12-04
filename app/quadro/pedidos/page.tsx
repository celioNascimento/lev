import type { Metadata } from 'next'
import { Suspense } from 'react'
import { EsqueletoContas } from '@/components/EsqueletoContas'
import { PedidosDoQuadro } from '@/components/PedidosDoQuadro'

export const metadata: Metadata = { title: 'Pedidos | Lev' }

export default function PaginaPedidos() {
  return (
    <Suspense fallback={<EsqueletoContas />}>
      <PedidosDoQuadro />
    </Suspense>
  )
}
