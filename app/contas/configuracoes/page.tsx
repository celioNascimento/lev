import type { Metadata } from 'next'
import { Suspense } from 'react'
import { ContasConfiguracoes } from '@/components/ContasConfiguracoes'
import { EsqueletoContas } from '@/components/EsqueletoContas'

export const metadata: Metadata = { title: 'Configurações | Lev' }

// A primeira leitura de um banco novo (90 dias) roda em segundo plano depois de conectar; precisa de tempo.
export const maxDuration = 300

export default function PaginaConfiguracoes() {
  return (
    <Suspense fallback={<EsqueletoContas />}>
      <ContasConfiguracoes />
    </Suspense>
  )
}
