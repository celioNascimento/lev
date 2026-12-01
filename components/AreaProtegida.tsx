import { Suspense } from 'react'
import { redirect } from 'next/navigation'
import { EsqueletoResumoHome } from '@/components/EsqueletoContas'
import { FerramentaCard } from '@/components/FerramentaCard'
import { HomeResumo } from '@/components/HomeResumo'
import { FERRAMENTAS } from '@/lib/ferramentas'
import { obterUsuarioAtual } from '@/lib/auth/sessao'

// Tudo o que só quem está logado pode ver. Lê a sessão no servidor a cada visita.
// O Sair, o tema e o aviso para cadastrar o segundo aparelho ficam só no ☰ do topo.
export async function AreaProtegida() {
  const usuario = await obterUsuarioAtual()
  if (!usuario) redirect('/entrar')

  return (
    <>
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
