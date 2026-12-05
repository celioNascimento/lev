import type { Metadata } from 'next'
import { Suspense } from 'react'
import { ContasMeuNome } from '@/components/ContasMeuNome'
import { EsqueletoContas } from '@/components/EsqueletoContas'

export const metadata: Metadata = { title: 'Meu perfil | Lev' }

export default function PaginaMeuNome() {
  return (
    <Suspense fallback={<EsqueletoContas />}>
      <ContasMeuNome />
    </Suspense>
  )
}
