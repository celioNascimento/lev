import type { SupabaseClient } from '@supabase/supabase-js'
import { somarDias, type Convite } from '@/lib/quadro/agenda'
import { soOQueOMuseVe } from '@/lib/quadro/filhos-compromisso'
import { comFiltroDeEspaco } from '@/lib/supabase/filtro-espaco'
import type { DataDaFamilia } from '@/lib/familia/datas'
import { semPresenteOculto } from '@/lib/muse/exclusoes'
import { datasParaOMuse } from '@/lib/muse/datas'
import { agendaParaOMuse, atencaoParaOMuse, contasParaOMuse, mesParaOMuse, type CompraLida, type TarefaLida } from '@/lib/muse/respostas'
import { listarContasAPagar, listarPagamentosConta } from './contas-a-pagar-repo'
import { lerCaixaDoMes } from './home-mes'
import { listarAgenda, listarLembretes } from './quadro-repo'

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

// `incluirParaOutros`: só a rota de agenda passa; atenção e análises leem sem o compromisso que a pessoa marcou "para" outro adulto.
export async function lerAgendaDoMuse(admin: SupabaseClient, e: { casaId: string; userId: string; hoje: string; dias: number; incluirParaOutros?: boolean }): Promise<Record<string, unknown>[]> {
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
  return agendaParaOMuse({ compromissos: soOQueOMuseVe(agenda.compromissos), convites: agenda.convites as Convite[], tarefas: tarefasLidas, compras: comprasLidas, adultos, userId: e.userId, hoje: e.hoje, dias: e.dias, incluirParaOutros: e.incluirParaOutros })
}

// O caixa do mês com a mesma conta da aba Mês, mas SEM os lançamentos com presente oculto (dos dois lados), tirados antes de somar.
// Sem login, o banco não esconde nada sozinho: o filtro é feito aqui, e a leitura inteira fica presa à casa da chave.
export async function lerMesDoMuse(admin: SupabaseClient, e: { casaId: string; mes: string; hoje: string }): Promise<Record<string, unknown>> {
  const db = comFiltroDeEspaco(admin, [e.casaId])
  return mesParaOMuse(await lerCaixaDoMes(db, e.mes, e.hoje, semPresenteOculto))
}

const dataDe = (dia: unknown, mes: unknown, ano: unknown): DataDaFamilia | null => (dia === null || dia === undefined || mes === null || mes === undefined ? null : { dia: Number(dia), mes: Number(mes), ano: ano === null || ano === undefined ? null : Number(ano) })

export async function lerAtencaoDoMuse(admin: SupabaseClient, e: { casaId: string; userId: string; hoje: string }): Promise<Record<string, unknown>[]> {
  const db = comFiltroDeEspaco(admin, [e.casaId])
  const ate = somarDias(e.hoje, 7)
  const [contas, pagamentos, agenda, lembretes, tarefas, membros, casamento] = await Promise.all([
    listarContasAPagar(db),
    listarPagamentosConta(db),
    listarAgenda(admin, e.casaId, e.hoje, ate),
    listarLembretes(admin, e.casaId, e.hoje),
    admin.from('quadro_tarefas').select('id, titulo, materia, prazo, responsavel_id, feita_em').eq('casa_id', e.casaId).is('feita_em', null).not('prazo', 'is', null).lte('prazo', ate).limit(500),
    admin.from('casa_membros').select('user_id').eq('casa_id', e.casaId).eq('papel', 'adulto'),
    admin.from('casa_datas').select('dia, mes, ano').eq('casa_id', e.casaId).eq('tipo', 'casamento').maybeSingle(),
  ])
  if (tarefas.error) falha('as tarefas', tarefas.error)
  if (membros.error) falha('os adultos da casa', membros.error)
  if (casamento.error) falha('o aniversário de casamento', casamento.error)
  const ids = (membros.data ?? []).map((m) => m.user_id as string)
  // Só os adultos: nome e aniversário de filho nunca são lidos.
  const perfis = ids.length > 0 ? await admin.from('perfis_pessoa').select('user_id, nome, nasc_dia, nasc_mes, nasc_ano').in('user_id', ids) : { data: [], error: null }
  if (perfis.error) falha('os perfis dos adultos', perfis.error)
  const porId = new Map((perfis.data ?? []).map((p) => [p.user_id as string, p]))
  return atencaoParaOMuse({
    contas,
    pagamentos,
    compromissos: soOQueOMuseVe(agenda.compromissos),
    convites: agenda.convites,
    tarefas: (tarefas.data ?? []).map((t) => ({ id: String(t.id), titulo: String(t.titulo), materia: (t.materia as string | null) ?? null, prazo: (t.prazo as string | null) ?? null, responsavelId: (t.responsavel_id as string | null) ?? null, feita: t.feita_em !== null })),
    lembretes,
    adultos: ids.map((id) => {
      const p = porId.get(id)
      return { userId: id, nome: (p?.nome as string | null) ?? null, data: dataDe(p?.nasc_dia, p?.nasc_mes, p?.nasc_ano) }
    }),
    casamento: casamento.data ? dataDe(casamento.data.dia, casamento.data.mes, casamento.data.ano) : null,
    userId: e.userId,
    hoje: e.hoje,
  })
}

// As datas dos adultos e o casamento (docs/passagem-datas-da-familia.md). Só adultos: nome e aniversário de filho nunca são lidos.
export async function lerDatasDoMuse(admin: SupabaseClient, e: { casaId: string; userId: string; hoje: string }): Promise<Record<string, unknown>[]> {
  const [membros, casamento] = await Promise.all([
    admin.from('casa_membros').select('user_id').eq('casa_id', e.casaId).eq('papel', 'adulto'),
    admin.from('casa_datas').select('dia, mes, ano').eq('casa_id', e.casaId).eq('tipo', 'casamento').maybeSingle(),
  ])
  if (membros.error) falha('os adultos da casa', membros.error)
  if (casamento.error) falha('o aniversário de casamento', casamento.error)
  const ids = (membros.data ?? []).map((m) => m.user_id as string)
  const perfis = ids.length > 0 ? await admin.from('perfis_pessoa').select('user_id, nome, nasc_dia, nasc_mes, nasc_ano').in('user_id', ids) : { data: [], error: null }
  if (perfis.error) falha('os perfis dos adultos', perfis.error)
  const porId = new Map((perfis.data ?? []).map((p) => [p.user_id as string, p]))
  return datasParaOMuse({
    adultos: ids.map((id) => {
      const p = porId.get(id)
      return { userId: id, nome: (p?.nome as string | null) ?? null, data: dataDe(p?.nasc_dia, p?.nasc_mes, p?.nasc_ano) }
    }),
    casamento: casamento.data ? dataDe(casamento.data.dia, casamento.data.mes, casamento.data.ano) : null,
    userId: e.userId,
    hoje: e.hoje,
  })
}
