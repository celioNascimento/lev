import { redirect } from 'next/navigation'
import { CabecalhoModulo } from '@/components/CabecalhoModulo'
import { QuadroLembretes } from '@/components/QuadroLembretes'
import { obterUsuarioAtual } from '@/lib/auth/sessao'
import { diaDeHoje } from '@/lib/financas/periodo'
import { somarDias } from '@/lib/quadro/agenda'
import { DIAS_DE_FEITOS } from '@/lib/quadro/lembretes'
import { criarClienteServidor } from '@/lib/supabase/server'
import { contextoDoQuadro, listarLembretes, listarMembros } from '@/services/quadro-repo'

// Os lembretes da família: os "da família" (todos veem, o tablet também) e os pessoais de quem está logado. O banco decide o que cada um lê.
export async function LembretesDoQuadro() {
  const usuario = await obterUsuarioAtual()
  if (!usuario) redirect('/entrar')

  const hoje = diaDeHoje()
  const db = await criarClienteServidor()
  const contexto = await contextoDoQuadro(db)
  const dados = contexto ? await Promise.all([listarLembretes(db, contexto.casaId, somarDias(hoje, -DIAS_DE_FEITOS)), listarMembros(db, contexto.casaId)]) : null

  return (
    <>
      <CabecalhoModulo rotulo="Lembretes" titulo="Quadro da família" modulo="quadro" />
      <main className="mx-auto flex w-full max-w-2xl flex-1 flex-col gap-4 px-5 py-4">
        {contexto && dados ? (
          <QuadroLembretes lembretes={dados[0]} membros={dados[1]} eu={usuario.id} papel={contexto.papel} hoje={hoje} />
        ) : (
          <p className="rounded-2xl bg-lev-card p-4 text-base text-zinc-600 ring-1 ring-zinc-200">O Quadro aparece quando você faz parte de uma família no Levia.</p>
        )}
      </main>
    </>
  )
}
