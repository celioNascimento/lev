import { notFound, redirect } from 'next/navigation'
import { CabecalhoModulo } from '@/components/CabecalhoModulo'
import { GestaoDaFamilia } from '@/components/GestaoDaFamilia'
import { obterUsuarioAtual } from '@/lib/auth/sessao'
import { cadastroAberto } from '@/lib/familia/chave'
import { criarClienteAdmin } from '@/lib/supabase/admin'
import { criarClienteServidor } from '@/lib/supabase/server'
import { lerGestao } from '@/services/familia-gestao'
import { criarGestaoRepo } from '@/services/familia-gestao-repo'

// A gestão da família. Com a chave desligada a página nem existe (404); sem a permissão de gerir, também não.
export async function GestaoDaFamiliaServidor() {
  if (!cadastroAberto()) notFound()
  const usuario = await obterUsuarioAtual()
  if (!usuario) redirect('/entrar')

  const dados = await lerGestao(criarGestaoRepo(await criarClienteServidor(), criarClienteAdmin(), usuario.id))
  if (!dados) notFound()

  return (
    <>
      <CabecalhoModulo rotulo="Família" titulo="Gerir a família" modulo="quadro" voltar={{ href: '/quadro', rotulo: 'Quadro' }} />
      <main className="mx-auto flex w-full max-w-2xl flex-1 flex-col gap-4 px-5 py-4">
        <GestaoDaFamilia membros={dados.membros} registro={dados.registro} eu={usuario.id} />
      </main>
    </>
  )
}
