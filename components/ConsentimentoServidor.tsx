import { redirect } from 'next/navigation'
import { CabecalhoModulo } from '@/components/CabecalhoModulo'
import { ConsentimentoDoCliente } from '@/components/ConsentimentoDoCliente'
import { obterUsuarioAtual } from '@/lib/auth/sessao'
import { PARAMETRO_DO_SUPABASE } from '@/lib/mcp/consentimento'
import { pedidoDaSessao } from '@/lib/mcp/sessao-do-pedido'
import { criarClienteAdmin } from '@/lib/supabase/admin'
import { criarClienteServidor } from '@/lib/supabase/server'
import { carregarConsentimento } from '@/services/conexoes-mcp'
import { criarConexoesRepo, criarOAuthDoUsuario } from '@/services/conexoes-mcp-repo'

export type PedidoDoConsentimento = Promise<Record<string, string | string[] | undefined>>

// Lê a sessão e o pedido no servidor e monta a tela. Já aprovado antes: segue direto para o endereço de volta (conferido no serviço).
export async function ConsentimentoServidor({ searchParams }: { searchParams: PedidoDoConsentimento }) {
  if (!(await obterUsuarioAtual())) redirect('/entrar')
  const busca = await searchParams
  const bruto = busca[PARAMETRO_DO_SUPABASE]
  const p = await pedidoDaSessao()
  const tela = p
    ? await carregarConsentimento({ repo: criarConexoesRepo(criarClienteAdmin()), oauth: criarOAuthDoUsuario(await criarClienteServidor()) }, p, typeof bruto === 'string' ? bruto : null)
    : ({ tipo: 'erro', erro: 'Entre no Levia de novo para continuar.' } as const)
  if (tela.tipo === 'redirecionar') redirect(tela.url)

  return (
    <>
      <CabecalhoModulo rotulo="Segurança" titulo="Conectar aplicativo" voltar={{ href: '/', rotulo: 'Início' }} />
      <main className="mx-auto mt-4 flex w-full max-w-2xl flex-col gap-6 px-5 pb-8">
        {tela.tipo === 'erro' ? (
          <p role="alert" className="rounded-xl bg-zinc-100 px-3 py-2 text-base text-zinc-800">
            {tela.erro}
          </p>
        ) : (
          <ConsentimentoDoCliente authorizationId={tela.authorizationId} cliente={tela.cliente} host={tela.host} aviso={tela.aviso} reconectando={tela.reconectando} />
        )}
      </main>
    </>
  )
}
