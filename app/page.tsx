import { Suspense } from 'react'
import { AreaProtegida } from '@/components/AreaProtegida'
import { CabecalhoHome } from '@/components/CabecalhoHome'
import { EsqueletoHome } from '@/components/EsqueletoContas'

export default function Home() {
  return (
    <>
      <CabecalhoHome />
      <main className="mx-auto flex w-full max-w-2xl flex-1 flex-col gap-4 px-5 py-4">
        {/* A sessão é lida em tempo de pedido, por isso fica atrás do Suspense. */}
        <Suspense fallback={<EsqueletoHome />}>
          <AreaProtegida />
        </Suspense>
      </main>
    </>
  )
}
