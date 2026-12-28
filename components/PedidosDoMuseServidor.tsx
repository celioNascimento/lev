import { redirect } from 'next/navigation'
import { CabecalhoModulo } from '@/components/CabecalhoModulo'
import { ListaDeCards } from '@/components/ListaDeCards'
import { PedidosDoMuse } from '@/components/PedidosDoMuse'
import { obterUsuarioAtual } from '@/lib/auth/sessao'
import { ROTA_CONFIG_DO_MUSE } from '@/lib/muse/rotas'
import { criarClienteAdmin } from '@/lib/supabase/admin'
import { criarClienteServidor } from '@/lib/supabase/server'
import { criarChavesRepo } from '@/services/chaves-muse-repo'
import { ERRO_DECISAO_FALHA, limparPedidosAntigos, listarPedidosDoMuse } from '@/services/muse-decisoes'
import { criarDecisoesRepo } from '@/services/muse-decisoes-repo'
import { criarGastosProximosRepo } from '@/services/muse-gastos-repo'

// Lê a sessão no servidor e mostra os pedidos do Muse que esperam a decisão da pessoa. Só adulto com senha + código vê a lista; quem não pode vê um aviso.
export async function PedidosDoMuseServidor() {
  const usuario = await obterUsuarioAtual()
  if (!usuario) redirect('/entrar')
  const supabase = await criarClienteServidor()
  const admin = criarClienteAdmin()
  const { data } = await supabase.auth.mfa.getAuthenticatorAssuranceLevel()
  const agora = new Date()
  let lista: Awaited<ReturnType<typeof listarPedidosDoMuse>>
  try {
    const repo = criarDecisoesRepo(admin)
    const papel = await criarChavesRepo(admin).papel(usuario.id)
    lista = await listarPedidosDoMuse(repo, { userId: usuario.id, papel, nivel: data?.currentLevel === 'aal2' ? 'aal2' : data?.currentLevel === 'aal1' ? 'aal1' : null, agora }, criarGastosProximosRepo(supabase))
    if (lista.ok) await limparPedidosAntigos(repo, usuario.id, agora)
  } catch (e) {
    console.error('Falha ao ler os pedidos do Muse:', e instanceof Error ? e.message : 'erro desconhecido')
    lista = { ok: false, erro: ERRO_DECISAO_FALHA }
  }
  return (
    <>
      <CabecalhoModulo rotulo="Pedidos para confirmar" voltar={{ href: '/', rotulo: 'Início' }} />
      <main className="mx-auto mt-4 flex w-full max-w-2xl flex-col gap-6 px-5 pb-8">
        {lista.ok ? (
          <>
            <PedidosDoMuse pedidos={lista.pedidos} />
            <ListaDeCards secoes={[{ titulo: null, itens: [{ rotulo: 'Chaves e conexão do Muse', descricao: 'Gere chaves, veja o que cada uma permite e revogue.', href: ROTA_CONFIG_DO_MUSE, icone: 'seguranca' }] }]} />
          </>
        ) : (
          <p className="rounded-xl bg-zinc-100 px-3 py-2 text-base text-zinc-800">{lista.erro}</p>
        )}
      </main>
    </>
  )
}
