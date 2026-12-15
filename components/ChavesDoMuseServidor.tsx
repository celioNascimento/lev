import { headers } from 'next/headers'
import { redirect } from 'next/navigation'
import { ChavesDoMuse } from '@/components/ChavesDoMuse'
import { AvisoDePedidosDoMuse } from '@/components/AvisoDePedidosDoMuse'
import { CabecalhoModulo } from '@/components/CabecalhoModulo'
import { obterUsuarioAtual } from '@/lib/auth/sessao'
import { criarClienteAdmin } from '@/lib/supabase/admin'
import { criarClienteServidor } from '@/lib/supabase/server'
import { listarChaves } from '@/services/chaves-muse'
import { criarChavesRepo } from '@/services/chaves-muse-repo'
import { contarPedidosPendentes } from '@/services/muse-decisoes'
import { criarDecisoesRepo } from '@/services/muse-decisoes-repo'

// Configurações > Muse: lê a sessão no servidor e mostra as chaves do Muse da pessoa (os pedidos têm tela própria). Só adulto com senha + código vê a lista; quem não pode vê um aviso.
export async function ChavesDoMuseServidor() {
  const usuario = await obterUsuarioAtual()
  if (!usuario) redirect('/entrar')
  const supabase = await criarClienteServidor()
  const { data } = await supabase.auth.mfa.getAuthenticatorAssuranceLevel()
  const lista = await listarChaves(criarChavesRepo(criarClienteAdmin()), { userId: usuario.id, nivel: data?.currentLevel === 'aal2' ? 'aal2' : null, agora: new Date() })
  // Só a contagem dos pedidos esperando, para o aviso no topo (a tela de aceite é outra). Falha de leitura = zero.
  const pedidos = lista.ok ? await contarPedidosPendentes(criarDecisoesRepo(criarClienteAdmin()), usuario.id, new Date()) : 0
  const h = await headers()
  const host = h.get('x-forwarded-host') ?? h.get('host')
  const base = process.env.MUSE_URL_PUBLICA?.trim().replace(/\/$/, '') || (host ? `${h.get('x-forwarded-proto') ?? 'https'}://${host}` : '')
  return (
    <>
      <CabecalhoModulo rotulo="Segurança" titulo="Muse (agente da Meta)" voltar={{ href: '/contas/configuracoes', rotulo: 'Configurações' }} />
      <main className="mx-auto mt-4 flex w-full max-w-2xl flex-col gap-6 px-5 pb-8">
        {lista.ok ? (
          <>
            <AvisoDePedidosDoMuse quantidade={pedidos} />
            <ChavesDoMuse chaves={lista.chaves} urlDoDocumento={`${base}/api/muse/openapi`} />
          </>
        ) : <p className="rounded-xl bg-zinc-100 px-3 py-2 text-base text-zinc-800">{lista.erro}</p>}
      </main>
    </>
  )
}
