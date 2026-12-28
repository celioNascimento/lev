import { headers } from 'next/headers'
import { redirect } from 'next/navigation'
import { CabecalhoModulo } from '@/components/CabecalhoModulo'
import { ListaDeAplicativosConectados } from '@/components/ListaDeAplicativosConectados'
import { CAMINHO_DO_MCP, baseDoLevia } from '@/lib/mcp/recurso'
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
  const h = await headers()
  const base = baseDoLevia(process.env, { host: h.get('x-forwarded-host') ?? h.get('host'), proto: h.get('x-forwarded-proto') })
  return (
    <>
      <CabecalhoModulo rotulo="Segurança" titulo="Aplicativos conectados" voltar={{ href: '/contas/configuracoes', rotulo: 'Configurações' }} />
      <main className="mx-auto mt-4 flex w-full max-w-2xl flex-col gap-6 px-5 pb-8">
        <p className="text-base text-zinc-700">Assistentes como o Claude se conectam pelo próprio aplicativo deles. Você aprova cada conexão aqui no Levia, com senha e código.</p>
        {lista.ok && base && (
          <div className="flex flex-col gap-1 rounded-2xl bg-lev-card p-4 shadow-sm ring-1 ring-zinc-200">
            <p className="text-base font-medium text-zinc-900">Como conectar o Claude</p>
            <p className="text-sm text-zinc-600">No Claude, em Configurações, Conectores, adicione um conector personalizado com este endereço:</p>
            <p className="break-all font-mono text-sm text-zinc-900">{`${base}${CAMINHO_DO_MCP}`}</p>
          </div>
        )}
        {lista.ok ? (
          <ListaDeAplicativosConectados conexoes={lista.conexoes} />
        ) : (
          <p className="rounded-xl bg-zinc-100 px-3 py-2 text-base text-zinc-800">{lista.erro}</p>
        )}
      </main>
    </>
  )
}
