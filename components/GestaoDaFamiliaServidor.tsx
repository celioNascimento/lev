import { notFound, redirect } from 'next/navigation'
import { CabecalhoModulo } from '@/components/CabecalhoModulo'
import { ConvitesDaFamilia } from '@/components/ConvitesDaFamilia'
import { FilhosDaFamilia } from '@/components/FilhosDaFamilia'
import { GestaoDaFamilia } from '@/components/GestaoDaFamilia'
import { TabletsDaFamilia } from '@/components/TabletsDaFamilia'
import { obterUsuarioAtual } from '@/lib/auth/sessao'
import { cadastroAberto } from '@/lib/familia/chave'
import { criarClienteAdmin } from '@/lib/supabase/admin'
import { criarClienteServidor } from '@/lib/supabase/server'
import { lerConvitesAtivos } from '@/services/familia-convite'
import { criarConviteRepo } from '@/services/familia-convite-repo'
import { lerGestao } from '@/services/familia-gestao'
import { criarGestaoRepo } from '@/services/familia-gestao-repo'

// A gestão da família. Com a chave desligada a página nem existe (404); sem a permissão de gerir, também não.
export async function GestaoDaFamiliaServidor() {
  if (!cadastroAberto()) notFound()
  const usuario = await obterUsuarioAtual()
  if (!usuario) redirect('/entrar')

  const db = await criarClienteServidor()
  const admin = criarClienteAdmin()
  const agora = new Date()
  const [dados, convites] = await Promise.all([lerGestao(criarGestaoRepo(db, admin, usuario.id)), lerConvitesAtivos(criarConviteRepo(db, admin, usuario.id), agora)])
  if (!dados) notFound()

  return (
    <>
      <CabecalhoModulo rotulo="Família" titulo="Gerir a família" modulo="quadro" voltar={{ href: '/quadro', rotulo: 'Quadro' }} />
      <main className="mx-auto flex w-full max-w-2xl flex-1 flex-col gap-4 px-5 py-4">
        <ConvitesDaFamilia convites={convites ?? []} agora={agora.toISOString()} />
        <FilhosDaFamilia filhos={dados.membros.filter((m) => m.papel === 'filho')} />
        <TabletsDaFamilia tablets={dados.membros.filter((m) => m.papel === 'quadro')} />
        <GestaoDaFamilia membros={dados.membros} registro={dados.registro} eu={usuario.id} />
      </main>
    </>
  )
}
