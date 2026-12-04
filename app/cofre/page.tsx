import type { Metadata } from 'next'
import { Suspense } from 'react'
import { CofreDaPessoa } from '@/components/CofreDaPessoa'
import { EsqueletoContas } from '@/components/EsqueletoContas'

export const metadata: Metadata = { title: 'Cofre de senhas | Lev' }

export default function PaginaCofre() {
  // A sessão é lida no pedido, por isso fica atrás do Suspense.
  return (
    <div className="flex min-h-dvh flex-1 flex-col bg-lev-fundo">
      <Suspense fallback={<EsqueletoContas />}>
        <CofreDaPessoa />
      </Suspense>
    </div>
  )
}
