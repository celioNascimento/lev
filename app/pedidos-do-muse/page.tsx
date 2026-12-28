import type { Metadata } from 'next'
import { Suspense } from 'react'
import { EsqueletoContas } from '@/components/EsqueletoContas'
import { PedidosDoMuseServidor } from '@/components/PedidosDoMuseServidor'

export const metadata: Metadata = { title: 'Pedidos para confirmar', robots: { index: false, follow: false } }

// A caixa de entrada do Muse: o que ele propôs e espera Confirmar ou Recusar. As chaves e a conexão ficam em Configurações > Muse.
export default function PaginaPedidosDoMuse() {
  return (
    <Suspense fallback={<EsqueletoContas />}>
      <PedidosDoMuseServidor />
    </Suspense>
  )
}
