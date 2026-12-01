import Link from 'next/link'
import { Suspense } from 'react'
import { redirect } from 'next/navigation'
import { EsqueletoResumoHome } from '@/components/EsqueletoContas'
import { FerramentaCard } from '@/components/FerramentaCard'
import { HomeResumo } from '@/components/HomeResumo'
import { FERRAMENTAS } from '@/lib/ferramentas'
import { obterUsuarioAtual } from '@/lib/auth/sessao'

// Tudo o que só quem está logado pode ver. Lê a sessão no servidor a cada visita.
// O Sair e o tema ficam no ☰ do topo.
export async function AreaProtegida() {
  const usuario = await obterUsuarioAtual()
  if (!usuario) redirect('/entrar')

  return (
    <>
      {usuario.aparelhos < 2 && (
        <p className="rounded-2xl bg-amber-50 px-3 py-2 text-sm text-amber-900">
          Cadastre um segundo aparelho para não ficar sem acesso se perder o celular.{' '}
          <Link href="/seguranca/configurar" className="font-semibold underline">
            Cadastrar agora
          </Link>
        </p>
      )}
      {/* O resumo lê o banco e pode demorar um pouco: os atalhos das ferramentas aparecem sem esperar por ele. */}
      <Suspense fallback={<EsqueletoResumoHome />}>
        <HomeResumo />
      </Suspense>
      <ul aria-label="Ferramentas" className="flex flex-col gap-3">
        {FERRAMENTAS.map((f) => (
          <FerramentaCard key={f.id} ferramenta={f} />
        ))}
      </ul>
    </>
  )
}
