import Link from 'next/link'
import { Suspense } from 'react'
import { obterUsuarioAtual } from '@/lib/auth/sessao'
import { cadastroAberto } from '@/lib/familia/chave'
import { criarClienteServidor } from '@/lib/supabase/server'
import { contextoGestaoDaPessoa } from '@/services/familia-gestao-repo'

async function Link_() {
  // Chave desligada: não lê nada e não mostra nada.
  if (!cadastroAberto()) return null
  const usuario = await obterUsuarioAtual()
  if (!usuario) return null
  const ctx = await contextoGestaoDaPessoa(await criarClienteServidor(), usuario.id)
  if (!ctx || ctx.papel !== 'adulto' || !ctx.podeGerir) return null
  return (
    <p className="mx-auto w-full max-w-2xl px-5 pb-4">
      <Link href="/familia" className="inline-flex min-h-11 items-center text-base text-lev-destaque underline">
        Gerir a família
      </Link>
    </p>
  )
}

// O atalho para a gestão só existe com a chave ligada e para quem pode gerir.
export function LinkGerirFamilia() {
  return (
    <Suspense fallback={null}>
      <Link_ />
    </Suspense>
  )
}
