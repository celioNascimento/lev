import { redirect } from 'next/navigation'
import { CabecalhoModulo } from '@/components/CabecalhoModulo'
import { ListaDeAplicativosConectados } from '@/components/ListaDeAplicativosConectados'
import { pedidoDaSessao } from '@/lib/mcp/sessao-do-pedido'
import { criarClienteAdmin } from '@/lib/supabase/admin'
import { listarConexoes } from '@/services/conexoes-mcp'
import { criarConexoesRepo } from '@/services/conexoes-mcp-repo'

// Configurações > Aplicativos conectados: as conexões ativas da pessoa (Claude e outros), com o que cada uma pode e o Desligar.
// Só adulto com senha + código vê a lista; quem não pode vê um aviso.
export async function AplicativosConectadosServidor() {
  const p = await pedidoDaSessao()
  if (!p) redirect('/entrar')
  const lista = await listarConexoes(criarConexoesRepo(criarClienteAdmin()), p)
  return (
    <>
      <CabecalhoModulo rotulo="Segurança" titulo="Aplicativos conectados" voltar={{ href: '/contas/configuracoes', rotulo: 'Configurações' }} />
      <main className="mx-auto mt-4 flex w-full max-w-2xl flex-col gap-6 px-5 pb-8">
        <p className="text-base text-zinc-700">Assistentes como o Claude se conectam pelo próprio aplicativo deles. Você aprova cada conexão aqui no Levia, com senha e código.</p>
        {lista.ok ? (
          <ListaDeAplicativosConectados conexoes={lista.conexoes} />
        ) : (
          <p className="rounded-xl bg-zinc-100 px-3 py-2 text-base text-zinc-800">{lista.erro}</p>
        )}
      </main>
    </>
  )
}
