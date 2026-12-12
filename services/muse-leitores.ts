import type { SupabaseClient } from '@supabase/supabase-js'
import { somarDias, type Convite } from '@/lib/quadro/agenda'
import { comFiltroDeEspaco } from '@/lib/supabase/filtro-espaco'
import { agendaParaOMuse, contasParaOMuse, type CompraLida, type TarefaLida } from '@/lib/muse/respostas'
import { listarContasAPagar, listarPagamentosConta } from './contas-a-pagar-repo'
import { listarAgenda } from './quadro-repo'

// Leitores do Muse. A chave do Muse não tem sessão, então a leitura vai com a chave de SERVIÇO (sem RLS).
// Por isso toda consulta aqui é presa à casa da chave (casa_id vindo da chave, nunca do pedido) e a pessoa da chave vem do banco.

function falha(acao: string, erro: { message: string }): never {
  throw new Error(`Falha ao ler ${acao}: ${erro.message}`)
}

export async function lerContasDoMuse(admin: SupabaseClient, e: { casaId: string; mes: string; hoje: string }): Promise<Record<string, unknown>[]> {
  // O filtro acrescenta "casa_id in (casa da chave)" em toda leitura; as tabelas das contas têm casa_id.
  const db = comFiltroDeEspaco(admin, [e.casaId])
  const [contas, pagamentos] = await Promise.all([listarContasAPagar(db), listarPagamentosConta(db)])
  return contasParaOMuse({ contas, pagamentos, mes: e.mes, hoje: e.hoje })
}

async function adultosDaCasa(admin: SupabaseClient, casaId: string): Promise<Set<string>> {
  const { data, error } = await admin.from('casa_membros').select('user_id').eq('casa_id', casaId).eq('papel', 'adulto')
  if (error) falha('os adultos da casa', error)
  return new Set((data ?? []).map((m) => m.user_id as string))
}

export async function lerAgendaDoMuse(admin: SupabaseClient, e: { casaId: string; userId: string; hoje: string; dias: number }): Promise<Record<string, unknown>[]> {
  const ate = somarDias(e.hoje, e.dias)
  const [agenda, adultos, tarefas, compras] = await Promise.all([
    listarAgenda(admin, e.casaId, e.hoje, ate),
    adultosDaCasa(admin, e.casaId),
    admin.from('quadro_tarefas').select('id, titulo, materia, prazo, responsavel_id, feita_em').eq('casa_id', e.casaId).is('feita_em', null).not('prazo', 'is', null).lte('prazo', ate).limit(500),
    admin.from('quadro_compras').select('id, nome, quantidade, loja, comprado').eq('casa_id', e.casaId).eq('comprado', false).limit(500),
  ])
  if (tarefas.error) falha('as tarefas', tarefas.error)
  if (compras.error) falha('as compras', compras.error)
  const tarefasLidas: TarefaLida[] = (tarefas.data ?? []).map((t) => ({ id: String(t.id), titulo: String(t.titulo), materia: (t.materia as string | null) ?? null, prazo: (t.prazo as string | null) ?? null, responsavelId: (t.responsavel_id as string | null) ?? null, feita: t.feita_em !== null }))
  const comprasLidas: CompraLida[] = (compras.data ?? []).map((c) => ({ id: String(c.id), nome: String(c.nome), quantidade: (c.quantidade as string | null) ?? null, loja: (c.loja as string | null) ?? null, comprado: Boolean(c.comprado) }))
  return agendaParaOMuse({ compromissos: agenda.compromissos, convites: agenda.convites as Convite[], tarefas: tarefasLidas, compras: comprasLidas, adultos, userId: e.userId, hoje: e.hoje, dias: e.dias })
}
