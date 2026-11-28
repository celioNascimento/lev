import { Suspense } from 'react'
import { BarraAbas } from '@/components/BarraAbas'

export default function LayoutContas({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-dvh flex-1 flex-col bg-lev-fundo pb-24">
      {children}
      <Suspense fallback={null}>
        <BarraAbas />
      </Suspense>
    </div>
  )
}
