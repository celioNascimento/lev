import { Suspense } from 'react'
import { AreaProtegida } from '@/components/AreaProtegida'
import { CabecalhoHome } from '@/components/CabecalhoHome'
import { EsqueletoHome } from '@/components/EsqueletoContas'
import { FaixaEspaco } from '@/components/FaixaEspaco'

export default function Home() {
  return (
    <>
      <CabecalhoHome />
      {/* O seletor lê a sessão e o cookie no pedido, por isso também fica atrás do Suspense. */}
      <Suspense fallback={null}>
        <FaixaEspaco />
      </Suspense>
      <main className="mx-auto flex w-full max-w-2xl flex-1 flex-col gap-4 px-5 py-4">
        {/* A sessão é lida em tempo de pedido, por isso fica atrás do Suspense. */}
        <Suspense fallback={<EsqueletoHome />}>
          <AreaProtegida />
        </Suspense>
      </main>
    </>
  )
}
