import type { Metadata } from 'next'
import { Suspense } from 'react'
import { ContasDoMes, type PedidoContas } from '@/components/ContasDoMes'
import { EsqueletoContas } from '@/components/EsqueletoContas'

export const metadata: Metadata = { title: 'Categorias do mês' }

// A tela própria das categorias do mês: todos os gastos e todas as entradas, com a comparação com o mês passado.
export default function PaginaCategoriasDoMes({ searchParams }: { searchParams: PedidoContas }) {
  return (
    <Suspense fallback={<EsqueletoContas variante="mes" />}>
      <ContasDoMes searchParams={searchParams} tela="categorias" />
    </Suspense>
  )
}
