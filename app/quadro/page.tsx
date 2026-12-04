import type { Metadata } from 'next'
import { Suspense } from 'react'
import { EsqueletoContas } from '@/components/EsqueletoContas'
import { QuadroDaFamilia } from '@/components/QuadroDaFamilia'

export const metadata: Metadata = { title: 'Quadro da família | Lev' }

export default function PaginaQuadro() {
  // A sessão é lida no pedido, por isso fica atrás do Suspense.
  return (
    <div className="flex min-h-dvh flex-1 flex-col bg-lev-fundo">
      <Suspense fallback={<EsqueletoContas />}>
        <QuadroDaFamilia />
      </Suspense>
    </div>
  )
}
