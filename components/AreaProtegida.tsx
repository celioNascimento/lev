import { Suspense } from 'react'
import { redirect } from 'next/navigation'
import { AtencaoDaHome } from '@/components/AtencaoDaHome'
import { EsqueletoResumoHome } from '@/components/EsqueletoContas'
import { HomeResumo } from '@/components/HomeResumo'
import { obterUsuarioAtual } from '@/lib/auth/sessao'

// Tudo o que só quem está logado pode ver. Lê a sessão no servidor a cada visita.
// Em cima, "O que pede atenção" (muda a cada dia); embaixo, o resumo. As ferramentas ficam só no ☰ do topo,
// junto com o Sair, o tema e o aviso para cadastrar o segundo aparelho.
export async function AreaProtegida() {
  const usuario = await obterUsuarioAtual()
  if (!usuario) redirect('/entrar')

  return (
    <>
      {/* Cada bloco lê o banco por conta própria: um não espera o outro. */}
      <Suspense fallback={<EsqueletoResumoHome />}>
        <AtencaoDaHome />
      </Suspense>
      <Suspense fallback={<EsqueletoResumoHome />}>
        <HomeResumo />
      </Suspense>
    </>
  )
}
