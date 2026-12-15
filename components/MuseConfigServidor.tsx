import { headers } from 'next/headers'
import { redirect } from 'next/navigation'
import { ComoConectarMuse } from '@/components/ComoConectarMuse'
import { CabecalhoModulo } from '@/components/CabecalhoModulo'
import { HubDoMuse } from '@/components/HubDoMuse'
import { ListaDeChavesDoMuse } from '@/components/ListaDeChavesDoMuse'
import { NovaChaveDoMuse } from '@/components/NovaChaveDoMuse'
import { OQueOMuseVe } from '@/components/OQueOMuseVe'
import { obterUsuarioAtual } from '@/lib/auth/sessao'
import { ROTA_CONFIG_DO_MUSE } from '@/lib/muse/rotas'
import { criarClienteAdmin } from '@/lib/supabase/admin'
import { criarClienteServidor } from '@/lib/supabase/server'
import { listarChaves } from '@/services/chaves-muse'
import { criarChavesRepo } from '@/services/chaves-muse-repo'
import { contarPedidosPendentes } from '@/services/muse-decisoes'
import { criarDecisoesRepo } from '@/services/muse-decisoes-repo'

export type TelaDoMuse = 'inicio' | 'chaves' | 'nova-chave' | 'como-conectar' | 'o-que-ve'

const TITULOS: Record<TelaDoMuse, string> = {
  inicio: 'Muse (agente da Meta)',
  chaves: 'Minhas chaves',
  'nova-chave': 'Gerar nova chave',
  'como-conectar': 'Como conectar',
  'o-que-ve': 'O que o Muse pode ver',
}

// Configurações > Muse: lê a sessão no servidor e monta a tela pedida (o início com os atalhos ou uma das telas de dentro). Só adulto com senha + código
// vê alguma coisa; quem não pode vê um aviso. Os pedidos do Muse têm tela própria (components/PedidosDoMuseServidor.tsx).
export async function MuseConfigServidor({ tela }: { tela: TelaDoMuse }) {
  const usuario = await obterUsuarioAtual()
  if (!usuario) redirect('/entrar')
  const supabase = await criarClienteServidor()
  const { data } = await supabase.auth.mfa.getAuthenticatorAssuranceLevel()
  const lista = await listarChaves(criarChavesRepo(criarClienteAdmin()), { userId: usuario.id, nivel: data?.currentLevel === 'aal2' ? 'aal2' : null, agora: new Date() })
  const ativas = lista.ok ? lista.chaves.filter((c) => c.estado === 'ativa').length : 0
  // Só a contagem dos pedidos esperando, para o aviso no início (a tela de aceite é outra). Falha de leitura = zero.
  const pedidos = lista.ok && tela === 'inicio' ? await contarPedidosPendentes(criarDecisoesRepo(criarClienteAdmin()), usuario.id, new Date()) : 0
  let urlDoDocumento = ''
  if (lista.ok && tela === 'como-conectar') {
    const h = await headers()
    const host = h.get('x-forwarded-host') ?? h.get('host')
    const base = process.env.MUSE_URL_PUBLICA?.trim().replace(/\/$/, '') || (host ? `${h.get('x-forwarded-proto') ?? 'https'}://${host}` : '')
    urlDoDocumento = `${base}/api/muse/openapi`
  }
  const voltar = tela === 'inicio' ? { href: '/contas/configuracoes', rotulo: 'Configurações' } : { href: ROTA_CONFIG_DO_MUSE, rotulo: 'Muse' }
  return (
    <>
      <CabecalhoModulo rotulo="Segurança" titulo={TITULOS[tela]} voltar={voltar} />
      <main className="mx-auto mt-4 flex w-full max-w-2xl flex-col gap-6 px-5 pb-8">
        {!lista.ok ? (
          <p className="rounded-xl bg-zinc-100 px-3 py-2 text-base text-zinc-800">{lista.erro}</p>
        ) : tela === 'inicio' ? (
          <HubDoMuse ativas={ativas} pedidos={pedidos} />
        ) : tela === 'chaves' ? (
          <ListaDeChavesDoMuse chaves={lista.chaves} />
        ) : tela === 'nova-chave' ? (
          <NovaChaveDoMuse ativas={ativas} />
        ) : tela === 'como-conectar' ? (
          <ComoConectarMuse urlDoDocumento={urlDoDocumento} />
        ) : (
          <OQueOMuseVe />
        )}
      </main>
    </>
  )
}
