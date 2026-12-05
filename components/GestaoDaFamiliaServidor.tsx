import { notFound, redirect } from 'next/navigation'
import { CabecalhoModulo } from '@/components/CabecalhoModulo'
import { DatasDaCasa } from '@/components/DatasDaCasa'
import { ConvitesDaFamilia } from '@/components/ConvitesDaFamilia'
import { FilhosDaFamilia } from '@/components/FilhosDaFamilia'
import { GestaoDaFamilia } from '@/components/GestaoDaFamilia'
import { TabletsDaFamilia } from '@/components/TabletsDaFamilia'
import { obterUsuarioAtual } from '@/lib/auth/sessao'
import { cadastroAberto } from '@/lib/familia/chave'
import { diaDeHoje } from '@/lib/financas/periodo'
import { criarClienteAdmin } from '@/lib/supabase/admin'
import { criarClienteServidor } from '@/lib/supabase/server'
import { lerDatasDaGestao } from '@/services/datas-familia'
import { criarDatasGestaoRepo } from '@/services/datas-familia-repo'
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
  // Aniversários (dos filhos e o de casamento): a leitura nunca derruba a tela; sem dado, aparece "sem data".
  const datas = await lerDatasDaGestao(criarDatasGestaoRepo(db, admin, usuario.id), dados.casaId)
  const hoje = diaDeHoje()

  return (
    <>
      <CabecalhoModulo rotulo="Família" titulo="Gerir a família" modulo="quadro" voltar={{ href: '/quadro', rotulo: 'Quadro' }} />
      <main className="mx-auto flex w-full max-w-2xl flex-1 flex-col gap-4 px-5 py-4">
        <ConvitesDaFamilia convites={convites ?? []} agora={agora.toISOString()} />
        <FilhosDaFamilia filhos={dados.membros.filter((m) => m.papel === 'filho')} datas={datas.porPessoa} hoje={hoje} />
        <DatasDaCasa casamento={datas.casamento} hoje={hoje} />
        <TabletsDaFamilia tablets={dados.membros.filter((m) => m.papel === 'quadro')} />
        <GestaoDaFamilia membros={dados.membros} registro={dados.registro} eu={usuario.id} />
      </main>
    </>
  )
}
