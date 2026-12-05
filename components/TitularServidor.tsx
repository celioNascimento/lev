import { redirect } from 'next/navigation'
import { CabecalhoModulo } from '@/components/CabecalhoModulo'
import { Titular } from '@/components/Titular'
import { obterUsuarioAtual } from '@/lib/auth/sessao'
import { ehEncarregado, TEXTO_SOLICITACOES } from '@/lib/privacidade/solicitacoes'
import { criarClienteAdmin } from '@/lib/supabase/admin'
import { lerPaginaDoTitular } from '@/services/solicitacoes-titular'
import { criarSolicitacoesRepo } from '@/services/solicitacoes-titular-repo'

// Lê a sessão no servidor e mostra os pedidos da pessoa. Filho e tablet só veem o aviso (o adulto responsável abre o pedido).
export async function TitularServidor() {
  const usuario = await obterUsuarioAtual()
  if (!usuario) redirect('/entrar')
  const pagina = await lerPaginaDoTitular(criarSolicitacoesRepo(criarClienteAdmin()), usuario.id)
  return (
    <>
      <CabecalhoModulo rotulo="Privacidade" titulo="Pedidos sobre meus dados" voltar={{ href: '/contas/configuracoes', rotulo: 'Configurações' }} />
      <main className="mx-auto mt-4 flex w-full max-w-2xl flex-col gap-6 px-5 pb-8">
        {pagina.tipo === 'nao_pode' ? (
          <p className="text-base text-zinc-700">{TEXTO_SOLICITACOES.filho}</p>
        ) : (
          <Titular filhos={pagina.filhos} pedidos={pagina.pedidos} ehEncarregado={ehEncarregado(usuario.id)} />
        )}
      </main>
    </>
  )
}
