import type { Metadata } from 'next'
import { Suspense } from 'react'
import { EsqueletoContas } from '@/components/EsqueletoContas'
import { TarefasDoQuadro } from '@/components/TarefasDoQuadro'

export const metadata: Metadata = { title: 'Tarefas | Lev' }

export default function PaginaTarefas() {
  return (
    <Suspense fallback={<EsqueletoContas />}>
      <TarefasDoQuadro />
    </Suspense>
  )
}
