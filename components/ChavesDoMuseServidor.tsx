import { headers } from 'next/headers'
import { redirect } from 'next/navigation'
import { ChavesDoMuse } from '@/components/ChavesDoMuse'
import { PedidosDoMuse } from '@/components/PedidosDoMuse'
import { CabecalhoModulo } from '@/components/CabecalhoModulo'
import { obterUsuarioAtual } from '@/lib/auth/sessao'
import { criarClienteAdmin } from '@/lib/supabase/admin'
import { criarClienteServidor } from '@/lib/supabase/server'
import { listarChaves } from '@/services/chaves-muse'
import { criarChavesRepo } from '@/services/chaves-muse-repo'
import { limparPedidosAntigos, pedidosPendentesDoDono } from '@/services/muse-decisoes'
import { criarDecisoesRepo } from '@/services/muse-decisoes-repo'
import { criarGastosProximosRepo } from '@/services/muse-gastos-repo'
import type { PedidoNaTela } from '@/lib/muse/pedidos-dono'

// Lê a sessão no servidor e mostra as chaves do Muse da pessoa. Só adulto com senha + código vê a lista; quem não pode vê um aviso.
export async function ChavesDoMuseServidor() {
  const usuario = await obterUsuarioAtual()
  if (!usuario) redirect('/entrar')
  const supabase = await criarClienteServidor()
  const { data } = await supabase.auth.mfa.getAuthenticatorAssuranceLevel()
  const lista = await listarChaves(criarChavesRepo(criarClienteAdmin()), { userId: usuario.id, nivel: data?.currentLevel === 'aal2' ? 'aal2' : null, agora: new Date() })
  // Os pedidos do Muse esperando decisão. Uma falha de leitura não derruba a tela das chaves (mostra a lista vazia).
  let pedidos: PedidoNaTela[] = []
  if (lista.ok) {
    try {
      const repo = criarDecisoesRepo(criarClienteAdmin())
      await limparPedidosAntigos(repo, usuario.id, new Date())
      pedidos = await pedidosPendentesDoDono(repo, usuario.id, new Date(), criarGastosProximosRepo(supabase))
    } catch (e) {
      console.error('Falha ao ler os pedidos do Muse:', e instanceof Error ? e.message : 'erro desconhecido')
    }
  }
  const h = await headers()
  const host = h.get('x-forwarded-host') ?? h.get('host')
  const base = process.env.MUSE_URL_PUBLICA?.trim().replace(/\/$/, '') || (host ? `${h.get('x-forwarded-proto') ?? 'https'}://${host}` : '')
  return (
    <>
      <CabecalhoModulo rotulo="Segurança" titulo="Muse (agente da Meta)" voltar={{ href: '/contas/configuracoes', rotulo: 'Configurações' }} />
      <main className="mx-auto mt-4 flex w-full max-w-2xl flex-col gap-6 px-5 pb-8">
        {lista.ok ? (
          <>
            <PedidosDoMuse pedidos={pedidos} />
            <ChavesDoMuse chaves={lista.chaves} urlDoDocumento={`${base}/api/muse/openapi`} />
          </>
        ) : <p className="rounded-xl bg-zinc-100 px-3 py-2 text-base text-zinc-800">{lista.erro}</p>}
      </main>
    </>
  )
}
