import { redirect } from 'next/navigation'
import { CabecalhoModulo } from '@/components/CabecalhoModulo'
import { QuadroTarefas } from '@/components/QuadroTarefas'
import { obterUsuarioAtual } from '@/lib/auth/sessao'
import { diaDeHoje } from '@/lib/financas/periodo'
import { somarDias } from '@/lib/quadro/agenda'
import { DIAS_DE_CONFERIDAS } from '@/lib/quadro/tarefas'
import { criarClienteServidor } from '@/lib/supabase/server'
import { contextoDoQuadro, listarMembros, listarTarefas } from '@/services/quadro-repo'

// As tarefas da família. Adulto, filho e tablet leem todas (o banco só barra quem não é da casa).
export async function TarefasDoQuadro() {
  const usuario = await obterUsuarioAtual()
  if (!usuario) redirect('/entrar')

  const hoje = diaDeHoje()
  const db = await criarClienteServidor()
  const contexto = await contextoDoQuadro(db)
  const dados = contexto ? await Promise.all([listarTarefas(db, contexto.casaId, somarDias(hoje, -DIAS_DE_CONFERIDAS)), listarMembros(db, contexto.casaId)]) : null

  return (
    <>
      <CabecalhoModulo rotulo="Tarefas" titulo="Quadro da família" modulo="quadro" />
      <main className="mx-auto flex w-full max-w-2xl flex-1 flex-col gap-4 px-5 py-4">
        {contexto && dados ? (
          <QuadroTarefas tarefas={dados[0]} membros={dados[1]} eu={usuario.id} papel={contexto.papel} hoje={hoje} />
        ) : (
          <p className="rounded-2xl bg-lev-card p-4 text-base text-zinc-600 ring-1 ring-zinc-200">O Quadro aparece quando você faz parte de uma família no Levia.</p>
        )}
      </main>
    </>
  )
}
