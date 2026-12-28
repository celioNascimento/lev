import type { Metadata } from 'next'
import { Suspense } from 'react'
import { ConsentimentoServidor, type PedidoDoConsentimento } from '@/components/ConsentimentoServidor'
import { EsqueletoContas } from '@/components/EsqueletoContas'

export const metadata: Metadata = { title: 'Conectar aplicativo', robots: { index: false, follow: false } }

// Para onde o Supabase (servidor OAuth) manda a pessoa quando o Claude pede para se conectar ao Levia.
export default function PaginaConsentimento({ searchParams }: { searchParams: PedidoDoConsentimento }) {
  return (
    <Suspense fallback={<EsqueletoContas />}>
      <ConsentimentoServidor searchParams={searchParams} />
    </Suspense>
  )
}
