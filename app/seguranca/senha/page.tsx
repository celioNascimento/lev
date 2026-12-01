import type { Metadata } from 'next'
import { Logo } from '@/components/Logo'
import { TelaTrocarSenha } from '@/components/TelaTrocarSenha'

export const metadata: Metadata = { title: 'Trocar senha | Lev' }

export default function PaginaTrocarSenha() {
  return (
    <main className="fundo-entrada flex w-full flex-1 flex-col items-center px-6 py-12">
      <div className="flex w-full max-w-sm flex-col gap-8">
        <header className="flex flex-col items-center gap-4 text-center">
          <Logo largura={96} />
          <h1 className="sr-only">Lev</h1>
          <div>
            <p className="text-2xl font-semibold text-zinc-900">Trocar a senha</p>
            <p className="mt-1.5 text-base text-zinc-500">Escolha uma senha só sua, que mais ninguém conheça.</p>
          </div>
        </header>
        <TelaTrocarSenha />
      </div>
    </main>
  )
}
