import { redirect } from 'next/navigation'
import { BotaoSair } from '@/components/BotaoSair'
import { CabecalhoModulo } from '@/components/CabecalhoModulo'
import { ExcluirConta } from '@/components/ExcluirConta'
import { obterUsuarioAtual } from '@/lib/auth/sessao'
import { criarClienteAdmin } from '@/lib/supabase/admin'
import { lerSituacaoDaExclusao } from '@/services/exclusao-conta'
import { criarExclusaoRepo } from '@/services/exclusao-conta-repo'

// Lê a sessão no servidor e mostra o pedido de exclusão (ou a carência, se já foi pedida). Filho e tablet não pedem.
export async function ExcluirContaServidor() {
  const usuario = await obterUsuarioAtual()
  if (!usuario) redirect('/entrar')
  const situacao = await lerSituacaoDaExclusao(criarExclusaoRepo(criarClienteAdmin()), usuario.id)
  const suspensa = situacao.tipo === 'pedido'
  return (
    <>
      <CabecalhoModulo rotulo="Privacidade" titulo="Excluir minha conta" voltar={suspensa ? undefined : { href: '/contas/configuracoes', rotulo: 'Configurações' }} />
      <main className="mx-auto mt-4 flex w-full max-w-2xl flex-col gap-6 px-5 pb-8">
        {situacao.tipo === 'nao_pode' ? (
          <p className="text-base text-zinc-700">Só um adulto pode pedir a exclusão da conta. Peça a um adulto da sua família.</p>
        ) : (
          <ExcluirConta situacao={situacao} />
        )}
        {suspensa && <div><BotaoSair /></div>}
      </main>
    </>
  )
}
