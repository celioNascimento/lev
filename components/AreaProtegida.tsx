import { Suspense } from 'react'
import { redirect } from 'next/navigation'
import { EsqueletoResumoHome } from '@/components/EsqueletoContas'
import { FerramentaCard } from '@/components/FerramentaCard'
import { HomeResumo } from '@/components/HomeResumo'
import { ferramentasDoPapel } from '@/lib/ferramentas'
import { obterUsuarioAtual } from '@/lib/auth/sessao'
import { criarClienteDoEspaco } from '@/lib/supabase/leitura'
import { papelDaPessoa } from '@/services/papel-repo'

// Tudo o que só quem está logado pode ver. Lê a sessão no servidor a cada visita.
// O Sair, o tema e o aviso para cadastrar o segundo aparelho ficam só no ☰ do topo.
export async function AreaProtegida() {
  const usuario = await obterUsuarioAtual()
  if (!usuario) redirect('/entrar')
  const papel = await papelDaPessoa(await criarClienteDoEspaco(), usuario.id)

  return (
    <>
      {/* O resumo lê o banco e pode demorar um pouco: os atalhos das ferramentas aparecem sem esperar por ele. */}
      <Suspense fallback={<EsqueletoResumoHome />}>
        <HomeResumo />
      </Suspense>
      <ul aria-label="Ferramentas" className="flex flex-col gap-3">
        {ferramentasDoPapel(papel).map((f) => (
          <FerramentaCard key={f.id} ferramenta={f} />
        ))}
      </ul>
    </>
  )
}
