import { notFound, redirect } from 'next/navigation'
import { CabecalhoModulo } from '@/components/CabecalhoModulo'
import { FilaTitular } from '@/components/FilaTitular'
import { obterUsuarioAtual } from '@/lib/auth/sessao'
import { criarClienteAdmin } from '@/lib/supabase/admin'
import { lerFila } from '@/services/solicitacoes-titular'
import { criarSolicitacoesRepo, LIMITE_DA_FILA } from '@/services/solicitacoes-titular-repo'

// Fila do encarregado. Quem não é o encarregado vê "página não encontrada", como se a tela não existisse.
export async function FilaTitularServidor() {
  const usuario = await obterUsuarioAtual()
  if (!usuario) redirect('/entrar')
  const pedidos = await lerFila(criarSolicitacoesRepo(criarClienteAdmin()), usuario.id)
  if (!pedidos) notFound()
  return (
    <>
      <CabecalhoModulo rotulo="Privacidade" titulo="Fila de pedidos" voltar={{ href: '/titular', rotulo: 'Pedidos' }} />
      <main className="mx-auto mt-4 flex w-full max-w-2xl flex-col gap-6 px-5 pb-8">
        <FilaTitular pedidos={pedidos} limiteAtingido={pedidos.length >= LIMITE_DA_FILA} />
      </main>
    </>
  )
}
