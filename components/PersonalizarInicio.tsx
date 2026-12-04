import { redirect } from 'next/navigation'
import { CabecalhoModulo } from '@/components/CabecalhoModulo'
import { PainelPersonalizarInicio } from '@/components/PainelPersonalizarInicio'
import { obterUsuarioAtual } from '@/lib/auth/sessao'
import { disposicaoPadrao } from '@/lib/home/blocos'
import { criarClienteDoEspaco } from '@/lib/supabase/leitura'
import { criarClienteServidor } from '@/lib/supabase/server'
import { criarClienteAdmin } from '@/lib/supabase/admin'
import { lerDisposicao } from '@/services/home-disposicao'
import { criarDisposicaoRepo } from '@/services/home-disposicao-repo'
import { papelDaPessoa } from '@/services/papel-repo'

// Lê a sessão no servidor e entrega a lista de blocos da pessoa, já com o que ela salvou.
export async function PersonalizarInicio() {
  const usuario = await obterUsuarioAtual()
  if (!usuario) redirect('/entrar')
  const papel = (await papelDaPessoa(await criarClienteDoEspaco(), usuario.id)) ?? 'adulto'
  const inicial = await lerDisposicao(criarDisposicaoRepo(await criarClienteServidor(), criarClienteAdmin(), usuario.id), papel)
  return (
    <>
      <CabecalhoModulo rotulo="Tela inicial" titulo="Personalizar a tela inicial" voltar={{ href: '/', rotulo: 'Início' }} />
      <main className="mx-auto mt-4 w-full max-w-2xl px-5 pb-8">
        <PainelPersonalizarInicio inicial={inicial} padrao={disposicaoPadrao(papel)} />
      </main>
    </>
  )
}
