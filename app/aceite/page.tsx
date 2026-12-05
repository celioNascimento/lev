import type { Metadata } from 'next'
import { redirect } from 'next/navigation'
import { Suspense } from 'react'
import { AceiteDosTextos } from '@/components/AceiteDosTextos'
import { Logo } from '@/components/Logo'
import { obterUsuarioAtual } from '@/lib/auth/sessao'
import { VERSAO_DOCUMENTOS } from '@/lib/legal/versoes'
import { criarClienteAdmin } from '@/lib/supabase/admin'
import { criarClienteServidor } from '@/lib/supabase/server'
import { lerSituacaoDoAceite } from '@/services/aceite'
import { criarAceiteRepo } from '@/services/aceite-repo'

export const metadata: Metadata = { title: 'Termos e privacidade | Lev', robots: { index: false, follow: false } }

export default function PaginaAceite() {
  return (
    <Suspense fallback={null}>
      <AceiteDaRota />
    </Suspense>
  )
}

async function AceiteDaRota() {
  const usuario = await obterUsuarioAtual()
  if (!usuario) redirect('/entrar')
  const situacao = await lerSituacaoDoAceite(criarAceiteRepo(await criarClienteServidor(), criarClienteAdmin(), usuario.id), VERSAO_DOCUMENTOS)

  return (
    <main className="fundo-entrada flex w-full flex-1 flex-col items-center px-6 py-12">
      <div className="flex w-full max-w-sm flex-col gap-8">
        <header className="flex flex-col items-center gap-4 text-center">
          <Logo largura={96} />
          <h1 className="sr-only">Lev</h1>
          <p className="text-2xl font-semibold text-zinc-900">Termos e privacidade</p>
        </header>
        <AceiteDosTextos situacao={situacao} />
      </div>
    </main>
  )
}
