import { Suspense } from 'react'
import { BarraAbas } from '@/components/BarraAbas'
import { BarraAbasContas } from '@/components/BarraAbasContas'

export default function LayoutContas({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-dvh flex-1 flex-col bg-lev-fundo pb-24">
      {children}
      {/* A barra aparece na hora; o ponto de "fatura para confirmar" chega quando a consulta termina. */}
      <Suspense
        fallback={
          <Suspense fallback={null}>
            <BarraAbas />
          </Suspense>
        }
      >
        <BarraAbasContas />
      </Suspense>
    </div>
  )
}
