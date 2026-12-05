import { redirect } from 'next/navigation'
import { CabecalhoModulo } from '@/components/CabecalhoModulo'
import { QuadroPedidos } from '@/components/QuadroPedidos'
import { obterUsuarioAtual } from '@/lib/auth/sessao'
import { diaDeHoje } from '@/lib/financas/periodo'
import { criarClienteServidor } from '@/lib/supabase/server'
import { contextoDoQuadro, listarMembros, listarPedidos, listarVistosERespostas } from '@/services/quadro-repo'

// A tela de pedidos de permissão. O banco decide o que cada papel lê: o filho só os pedidos dele (sem ver quem respondeu o quê);
// o adulto, os da casa com quem já viu e o que cada um respondeu; o tablet, nada.
export async function PedidosDoQuadro() {
  const usuario = await obterUsuarioAtual()
  if (!usuario) redirect('/entrar')

  const db = await criarClienteServidor()
  const contexto = await contextoDoQuadro(db)
  let dados: Parameters<typeof QuadroPedidos>[0] | null = null
  if (contexto) {
    const pedidos = contexto.papel === 'quadro' ? [] : await listarPedidos(db, contexto.casaId)
    const [membros, extras] = await Promise.all([
      listarMembros(db, contexto.casaId),
      contexto.papel === 'adulto' ? listarVistosERespostas(db, contexto.casaId, pedidos.map((p) => p.id)) : { vistos: [], respostas: [] },
    ])
    dados = { pedidos, vistos: extras.vistos, respostas: extras.respostas, membros, eu: usuario.id, papel: contexto.papel, hoje: diaDeHoje() }
  }

  return (
    <>
      <CabecalhoModulo rotulo="Pedidos" titulo="Quadro da família" modulo="quadro" />
      <main className="mx-auto flex w-full max-w-2xl flex-1 flex-col gap-4 px-5 py-4">
        {dados ? <QuadroPedidos {...dados} /> : <p className="rounded-2xl bg-lev-card p-4 text-base text-zinc-600 ring-1 ring-zinc-200">O Quadro aparece quando você faz parte de uma família no Levia.</p>}
      </main>
    </>
  )
}
