import type { Metadata } from 'next'
import { Suspense } from 'react'
import { ContasAdicionarBanco } from '@/components/ContasAdicionarBanco'
import { EsqueletoContas } from '@/components/EsqueletoContas'

export const metadata: Metadata = { title: 'Adicionar outro banco | Lev' }

// A primeira leitura de um banco novo (90 dias) roda em segundo plano depois de conectar; precisa de tempo.
export const maxDuration = 300

export default function PaginaAdicionarBanco() {
  return (
    <Suspense fallback={<EsqueletoContas />}>
      <ContasAdicionarBanco />
    </Suspense>
  )
}
