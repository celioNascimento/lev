import type { Metadata } from 'next'
import { connection } from 'next/server'
import { notFound } from 'next/navigation'
import { Suspense } from 'react'
import { Logo } from '@/components/Logo'
import { PareamentoDoTablet } from '@/components/PareamentoDoTablet'
import { cadastroAberto } from '@/lib/familia/chave'

export const metadata: Metadata = { title: 'Parear o tablet | Lev', robots: { index: false, follow: false } }

export default function PaginaTablet() {
  return (
    <Suspense fallback={null}>
      <TabletDaRota />
    </Suspense>
  )
}

// Abre sem login (o tablet ainda não tem conta). Com a chave de abertura desligada a página nem existe.
// connection(): a chave é lida a cada pedido (na Vercel), nunca congelada na hora do build.
async function TabletDaRota() {
  await connection()
  if (!cadastroAberto()) notFound()
  return (
    <main className="fundo-entrada flex w-full flex-1 flex-col items-center px-6 py-12">
      <div className="flex w-full max-w-sm flex-col gap-8">
        <header className="flex flex-col items-center gap-4 text-center">
          <Logo largura={96} />
          <h1 className="sr-only">Lev</h1>
          <div>
            <p className="text-2xl font-semibold text-zinc-900">Parear o tablet</p>
            <p className="mt-1.5 text-base text-zinc-500">Digite o código que um adulto da família gerou. O tablet passa a mostrar só o Quadro da família.</p>
          </div>
        </header>
        <PareamentoDoTablet />
      </div>
    </main>
  )
}
