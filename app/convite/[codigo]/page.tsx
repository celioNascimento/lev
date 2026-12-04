import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { Suspense } from 'react'
import { AceitarConvite } from '@/components/AceitarConvite'
import { Logo } from '@/components/Logo'
import { cadastroAberto } from '@/lib/familia/chave'
import { normalizarCodigo } from '@/lib/familia/convite'
import { criarClienteAdmin } from '@/lib/supabase/admin'
import { consultarConvite } from '@/services/familia-convite'
import { criarConviteRepo } from '@/services/familia-convite-repo'

export const metadata: Metadata = { title: 'Convite | Lev', robots: { index: false, follow: false } }

export default function PaginaConvite({ params }: { params: Promise<{ codigo: string }> }) {
  return (
    <Suspense fallback={null}>
      <ConviteDaRota params={params} />
    </Suspense>
  )
}

async function ConviteDaRota({ params }: { params: Promise<{ codigo: string }> }) {
  // Chave desligada: a página nem existe.
  if (!cadastroAberto()) notFound()
  const codigo = normalizarCodigo((await params).codigo)
  const convite = await consultarConvite(criarConviteRepo(null, criarClienteAdmin(), null), codigo, new Date())

  return (
    <main className="fundo-entrada flex w-full flex-1 flex-col items-center px-6 py-12">
      <div className="flex w-full max-w-sm flex-col gap-8">
        <header className="flex flex-col items-center gap-4 text-center">
          <Logo largura={96} />
          <h1 className="sr-only">Lev</h1>
          {convite ? (
            <div>
              <p className="text-2xl font-semibold text-zinc-900">Convite para a família</p>
              <p className="mt-1.5 text-base text-zinc-500">Escolha a sua senha. Depois, você cadastra o código de segurança no seu celular.</p>
            </div>
          ) : (
            <div>
              <p className="text-2xl font-semibold text-zinc-900">Este convite não vale mais</p>
              <p className="mt-1.5 text-base text-zinc-500">Ele já foi usado, foi cancelado ou passou de 48 horas. Peça um novo a quem convidou você.</p>
            </div>
          )}
        </header>
        {convite && <AceitarConvite codigo={codigo} nomeConvidado={convite.nome} />}
      </div>
    </main>
  )
}
