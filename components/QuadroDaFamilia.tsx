import { redirect } from 'next/navigation'
import { CabecalhoModulo } from '@/components/CabecalhoModulo'
import { QuadroCompras } from '@/components/QuadroCompras'
import { obterUsuarioAtual } from '@/lib/auth/sessao'
import { criarClienteServidor } from '@/lib/supabase/server'
import { contextoDoQuadro, listarCompras } from '@/services/quadro-repo'

// A tela do Quadro da Família. Por enquanto é a lista de compras; agenda, tarefas e lembretes entram nas próximas entregas.
export async function QuadroDaFamilia() {
  const usuario = await obterUsuarioAtual()
  if (!usuario) redirect('/entrar')

  const db = await criarClienteServidor()
  const contexto = await contextoDoQuadro(db)
  const itens = contexto ? await listarCompras(db, contexto.casaId) : []

  return (
    <>
      <CabecalhoModulo rotulo="Lista de compras" titulo="Quadro da família" modulo="quadro" />
      <main className="mx-auto flex w-full max-w-2xl flex-1 flex-col gap-4 px-5 py-4">
        {contexto ? (
          <QuadroCompras itens={itens} papel={contexto.papel} />
        ) : (
          <p className="rounded-2xl bg-lev-card p-4 text-base text-zinc-600 ring-1 ring-zinc-200">O Quadro aparece quando você faz parte de uma família no Levia.</p>
        )}
      </main>
    </>
  )
}
