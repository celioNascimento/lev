import { redirect } from 'next/navigation'
import { CabecalhoModulo } from '@/components/CabecalhoModulo'
import { QuadroAgenda } from '@/components/QuadroAgenda'
import { obterUsuarioAtual } from '@/lib/auth/sessao'
import { diaDeHoje } from '@/lib/financas/periodo'
import { horaDeAgora } from '@/lib/home/modulos'
import { agruparPorDia, ocorrenciasEntre, somarDias } from '@/lib/quadro/agenda'
import { podeVerCusto } from '@/lib/quadro/custo'
import { criarClienteAdmin } from '@/lib/supabase/admin'
import { criarClienteServidor } from '@/lib/supabase/server'
import { impactosDosCustos, listarCategoriasDeCusto, listarCustos } from '@/services/quadro-custos-repo'
import { contextoDoQuadro, filhosDormentes, listarAgenda, listarMembros } from '@/services/quadro-repo'

// Quantos dias à frente a agenda mostra.
const DIAS_A_FRENTE = 60

// A agenda da família: compromissos e convites dos próximos dias.
export async function AgendaDoQuadro() {
  const usuario = await obterUsuarioAtual()
  if (!usuario) redirect('/entrar')

  const hoje = diaDeHoje()
  const agora = horaDeAgora()
  const db = await criarClienteServidor()
  const contexto = await contextoDoQuadro(db)
  const dados = contexto
    ? await Promise.all([listarAgenda(db, contexto.casaId, hoje, somarDias(hoje, DIAS_A_FRENTE)), listarMembros(db, contexto.casaId)])
    : null

  const ocorrencias = contexto && dados ? ocorrenciasEntre(dados[0].compromissos, hoje, somarDias(hoje, DIAS_A_FRENTE)) : []

  // Custo é dinheiro da casa: só adulto lê (filho e tablet nem chegam a pedir; o banco também barra).
  // Falha ao ler o custo não derruba a agenda.
  let custos: Awaited<ReturnType<typeof listarCustos>> = []
  let impactos: Awaited<ReturnType<typeof impactosDosCustos>> = {}
  let categorias: string[] = []
  if (contexto && dados && podeVerCusto(contexto.papel)) {
    try {
      custos = await listarCustos(db, contexto.casaId, dados[0].compromissos.map((c) => c.id))
      ;[impactos, categorias] = await Promise.all([impactosDosCustos(db, contexto.casaId, hoje, ocorrencias, custos), listarCategoriasDeCusto(db)])
    } catch {
      custos = []
    }
  }

  // Quais filhos ainda não têm acesso: só o adulto cria compromisso, então só ele precisa dessa lista (para o aviso "sem acesso ainda").
  let dormentes: string[] = []
  if (contexto && contexto.papel === 'adulto') {
    try {
      dormentes = await filhosDormentes(criarClienteAdmin(), contexto.casaId)
    } catch {
      dormentes = []
    }
  }

  return (
    <>
      <CabecalhoModulo rotulo="Agenda" titulo="Quadro da família" modulo="quadro" />
      <main className="mx-auto flex w-full max-w-2xl flex-1 flex-col gap-4 px-5 py-4">
        {contexto && dados ? (
          <QuadroAgenda
            dias={agruparPorDia(ocorrencias)}
            convites={dados[0].convites}
            membros={dados[1]}
            eu={usuario.id}
            papel={contexto.papel}
            hoje={hoje}
            agora={agora}
            custos={custos}
            impactos={impactos}
            categorias={categorias}
            dormentes={dormentes}
          />
        ) : (
          <p className="rounded-2xl bg-lev-card p-4 text-base text-zinc-600 ring-1 ring-zinc-200">O Quadro aparece quando você faz parte de uma família no Levia.</p>
        )}
      </main>
    </>
  )
}
