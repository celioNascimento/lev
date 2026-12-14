import type { SupabaseClient } from '@supabase/supabase-js'
import { GRUPOS } from '@/lib/financas/categorias'
import { comFiltroDeEspaco } from '@/lib/supabase/filtro-espaco'
import type { PedidoDeAgenda } from '@/lib/muse/respostas'
import type { CompromissoDoMuse, NovoPedido, PedidosRepo } from './muse-pedidos'
import { carregarCategorias } from './personalizacao-repo'

// Tudo aqui usa o cliente de SERVIÇO: `muse_pedidos` não tem política para o navegador. Quem chama já conferiu a chave do Muse
// e passa a chave, a pessoa e a casa que vêm do banco, nunca do corpo do pedido.

const COLUNAS = 'id, acao, titulo, dia, hora_inicio, hora_fim, local, compromisso_id, valor, grupo, sub, nota, expira_em, decisao'

type Linha = {
  id: string
  acao: string
  titulo: string | null
  dia: string | null
  hora_inicio: string | null
  hora_fim: string | null
  local: string | null
  compromisso_id: string | null
  valor: number | string | null
  grupo: string | null
  sub: string | null
  nota: string | null
  expira_em: string
  decisao: string | null
}

// O banco devolve "HH:MM:SS"; o app e o Muse falam "HH:MM".
const hhmm = (h: string | null) => (h ? h.slice(0, 5) : null)

const paraPedido = (l: Linha): PedidoDeAgenda => ({
  id: l.id,
  acao: l.acao === 'excluir' ? 'excluir' : l.acao === 'conta' ? 'conta' : l.acao === 'gasto' ? 'gasto' : l.acao === 'plano' ? 'plano' : 'criar',
  titulo: l.titulo,
  dia: l.dia,
  horaInicio: hhmm(l.hora_inicio),
  horaFim: hhmm(l.hora_fim),
  local: l.local,
  compromissoId: l.compromisso_id,
  valor: l.valor === null ? null : Number(l.valor),
  grupo: l.grupo,
  sub: l.sub,
  nota: l.nota,
  expiraEm: l.expira_em,
  decisao: l.decisao === 'confirmado' || l.decisao === 'recusado' ? l.decisao : null,
})

function falha(acao: string, erro: { message: string }): never {
  // Só a ação e a mensagem do banco: nunca o título, o local nem a chave.
  throw new Error(`Falha ao ${acao}: ${erro.message}`)
}

export function criarPedidosRepo(db: SupabaseClient): PedidosRepo {
  return {
    async pendentesDaChave(chaveId, agora) {
      const { data, error } = await db.from('muse_pedidos').select(COLUNAS).eq('chave_id', chaveId).is('decisao', null).gt('expira_em', agora.toISOString()).order('criado_em').limit(50)
      if (error) falha('ler os pedidos pendentes', error)
      return ((data ?? []) as Linha[]).map(paraPedido)
    },

    async contarDesde(chaveId, desde) {
      const { count, error } = await db.from('muse_pedidos').select('id', { count: 'exact', head: true }).eq('chave_id', chaveId).gte('criado_em', desde.toISOString())
      if (error) falha('contar os pedidos', error)
      return count ?? Number.POSITIVE_INFINITY
    },

    async criar(d: NovoPedido) {
      const { data, error } = await db
        .from('muse_pedidos')
        .insert({
          chave_id: d.chaveId,
          user_id: d.userId,
          casa_id: d.casaId,
          acao: d.acao,
          titulo: d.conta?.nome ?? d.gasto?.descricao ?? d.plano?.titulo ?? d.dados?.titulo ?? null,
          dia: d.conta?.vencimento ?? d.gasto?.data ?? d.plano?.dia ?? d.dados?.dia ?? null,
          valor: d.conta?.valor ?? d.gasto?.valor ?? d.plano?.valor ?? null,
          grupo: d.conta?.grupo ?? d.gasto?.grupo ?? d.plano?.grupo ?? null,
          sub: d.conta?.sub ?? d.gasto?.sub ?? null,
          nota: d.gasto && d.gasto.nota !== '' ? d.gasto.nota : null,
          hora_inicio: d.plano?.horaInicio ?? d.dados?.horaInicio ?? null,
          hora_fim: d.plano?.horaFim ?? d.dados?.horaFim ?? null,
          local: d.plano?.local ?? d.dados?.local ?? null,
          compromisso_id: d.compromissoId,
          expira_em: d.expiraEm,
        })
        .select(COLUNAS)
        .single()
      if (error || !data) falha('criar o pedido', error ?? { message: 'sem retorno' })
      return paraPedido(data as Linha)
    },

    async porId(chaveId, id) {
      const { data, error } = await db.from('muse_pedidos').select(COLUNAS).eq('id', id).eq('chave_id', chaveId).maybeSingle()
      if (error) falha('ler o pedido', error)
      return data ? paraPedido(data as Linha) : null
    },

    async compromissosDoMuse(casaId, hoje): Promise<CompromissoDoMuse[]> {
      const { data, error } = await db.from('quadro_compromissos').select('id, titulo, dia, hora_inicio').eq('casa_id', casaId).eq('origem', 'muse').gte('dia', hoje).order('dia').order('hora_inicio').limit(50)
      if (error) falha('ler os compromissos do Muse', error)
      return (data ?? []).map((c) => ({ id: String(c.id), titulo: String(c.titulo), dia: String(c.dia), horaInicio: hhmm((c.hora_inicio as string | null) ?? null) }))
    },

    async compromissoDaCasa(casaId, id) {
      const { data, error } = await db.from('quadro_compromissos').select('origem, titulo').eq('casa_id', casaId).eq('id', id).maybeSingle()
      if (error) falha('ler o compromisso', error)
      return data ? { origem: (data.origem as string | null) ?? null, titulo: (data.titulo as string | null) ?? null } : null
    },

    // Leitura com a chave de serviço, presa à casa da chave (nunca a casa do corpo do pedido).
    async categoriasDaCasa(casaId) {
      const c = await carregarCategorias(comFiltroDeEspaco(db, [casaId]))
      return { grupos: [...new Set([...c.grupos, ...GRUPOS])], regras: c.regras }
    },
  }
}
