import type { Metadata } from 'next'
import Link from 'next/link'
import { Suspense } from 'react'
import { ContasDoMes } from '@/components/ContasDoMes'

export const metadata: Metadata = { title: 'Contas e movimentações | Lev' }

export default function PaginaContas({ searchParams }: { searchParams: Promise<{ mes?: string | string[] }> }) {
  return (
    <main className="mx-auto flex w-full max-w-2xl flex-1 flex-col gap-6 px-5 py-8">
      <header className="flex items-center justify-between gap-3">
        <h1 className="text-2xl font-semibold text-zinc-900">Como está o mês</h1>
        <Link href="/" className="rounded-full px-4 py-2 text-base text-zinc-700 hover:bg-zinc-100">
          Início
        </Link>
      </header>
      {/* A sessão e o mês escolhido são lidos no pedido, por isso ficam atrás do Suspense. */}
      <Suspense fallback={<p className="text-base text-zinc-600">Carregando…</p>}>
        <ContasDoMes searchParams={searchParams} />
      </Suspense>
    </main>
  )
}
