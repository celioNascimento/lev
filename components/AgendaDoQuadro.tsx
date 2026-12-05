import { redirect } from 'next/navigation'
import { CabecalhoModulo } from '@/components/CabecalhoModulo'
import { QuadroAgenda } from '@/components/QuadroAgenda'
import { obterUsuarioAtual } from '@/lib/auth/sessao'
import { diaDeHoje } from '@/lib/financas/periodo'
import { agruparPorDia, ocorrenciasEntre, somarDias } from '@/lib/quadro/agenda'
import { criarClienteServidor } from '@/lib/supabase/server'
import { contextoDoQuadro, listarAgenda, listarMembros } from '@/services/quadro-repo'

// Quantos dias à frente a agenda mostra.
const DIAS_A_FRENTE = 60

// A agenda da família: compromissos e convites dos próximos dias.
export async function AgendaDoQuadro() {
  const usuario = await obterUsuarioAtual()
  if (!usuario) redirect('/entrar')

  const hoje = diaDeHoje()
  const db = await criarClienteServidor()
  const contexto = await contextoDoQuadro(db)
  const dados = contexto
    ? await Promise.all([listarAgenda(db, contexto.casaId, hoje, somarDias(hoje, DIAS_A_FRENTE)), listarMembros(db, contexto.casaId)])
    : null

  return (
    <>
      <CabecalhoModulo rotulo="Agenda" titulo="Quadro da família" modulo="quadro" />
      <main className="mx-auto flex w-full max-w-2xl flex-1 flex-col gap-4 px-5 py-4">
        {contexto && dados ? (
          <QuadroAgenda
            dias={agruparPorDia(ocorrenciasEntre(dados[0].compromissos, hoje, somarDias(hoje, DIAS_A_FRENTE)))}
            convites={dados[0].convites}
            membros={dados[1]}
            eu={usuario.id}
            papel={contexto.papel}
            hoje={hoje}
          />
        ) : (
          <p className="rounded-2xl bg-lev-card p-4 text-base text-zinc-600 ring-1 ring-zinc-200">O Quadro aparece quando você faz parte de uma família no Levia.</p>
        )}
      </main>
    </>
  )
}
