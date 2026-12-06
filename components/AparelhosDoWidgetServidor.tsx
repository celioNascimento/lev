import { redirect } from 'next/navigation'
import { AparelhosDoWidget } from '@/components/AparelhosDoWidget'
import { CabecalhoModulo } from '@/components/CabecalhoModulo'
import { obterUsuarioAtual } from '@/lib/auth/sessao'
import { criarClienteAdmin } from '@/lib/supabase/admin'
import { listarAparelhos } from '@/services/aparelhos-widget'
import { criarAparelhosRepo } from '@/services/aparelhos-widget-repo'

// Lê a sessão no servidor e mostra os aparelhos do widget (os da pessoa e, para adulto, os da família).
export async function AparelhosDoWidgetServidor() {
  const usuario = await obterUsuarioAtual()
  if (!usuario) redirect('/entrar')
  const aparelhos = await listarAparelhos(criarAparelhosRepo(criarClienteAdmin()), usuario.id)
  return (
    <>
      <CabecalhoModulo rotulo="Segurança" titulo="Aparelhos do widget" voltar={{ href: '/contas/configuracoes', rotulo: 'Configurações' }} />
      <main className="mx-auto mt-4 flex w-full max-w-2xl flex-col gap-6 px-5 pb-8">
        <AparelhosDoWidget aparelhos={aparelhos} />
      </main>
    </>
  )
}
