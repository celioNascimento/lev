import type { SupabaseClient } from '@supabase/supabase-js'
import type { CompromissoVisto, PedidoDoDono } from '@/lib/muse/pedidos-dono'
import type { DecisoesRepo } from './muse-decisoes'

// Cliente de SERVIÇO: `muse_pedidos` não tem política para o navegador. Todas as leituras e gravações levam o `user_id` do dono
// (que vem da sessão, nunca do pedido), então ninguém decide o pedido de outra pessoa.

const COLUNAS = 'id, user_id, casa_id, acao, titulo, dia, hora_inicio, hora_fim, local, compromisso_id, valor, grupo, sub, nota, criado_em, expira_em, decisao'

type Linha = {
  id: string
  user_id: string
  casa_id: string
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
  criado_em: string
  expira_em: string
  decisao: string | null
}

const hhmm = (h: string | null) => (h ? h.slice(0, 5) : null)

const paraPedido = (l: Linha): PedidoDoDono => ({
  id: l.id,
  userId: l.user_id,
  casaId: l.casa_id,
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
  criadoEm: l.criado_em,
  expiraEm: l.expira_em,
  decisao: l.decisao === 'confirmado' || l.decisao === 'recusado' ? l.decisao : null,
})

function falha(acao: string, erro: { message: string }): never {
  // Só a ação e a mensagem do banco: nunca o título, o local nem a chave.
  throw new Error(`Falha ao ${acao}: ${erro.message}`)
}

export function criarDecisoesRepo(db: SupabaseClient): DecisoesRepo {
  return {
    async pendentes(userId, agora) {
      const { data, error } = await db.from('muse_pedidos').select(COLUNAS).eq('user_id', userId).is('decisao', null).gt('expira_em', agora.toISOString()).order('criado_em').limit(20)
      if (error) falha('ler os pedidos do Muse', error)
      return ((data ?? []) as Linha[]).map(paraPedido)
    },

    async porId(userId, id) {
      const { data, error } = await db.from('muse_pedidos').select(COLUNAS).eq('id', id).eq('user_id', userId).maybeSingle()
      if (error) falha('ler o pedido do Muse', error)
      return data ? paraPedido(data as Linha) : null
    },

    // Só um chamado ganha: a gravação exige pedido ainda sem decisão e dentro da validade.
    async marcar(id, userId, decisao, agora) {
      const { data, error } = await db
        .from('muse_pedidos')
        .update({ decisao, decidido_em: agora.toISOString() })
        .eq('id', id)
        .eq('user_id', userId)
        .is('decisao', null)
        .gt('expira_em', agora.toISOString())
        .select('id')
      if (error) falha('gravar a decisão', error)
      return (data?.length ?? 0) > 0
    },

    async desfazer(id, userId) {
      const { error } = await db.from('muse_pedidos').update({ decisao: null, decidido_em: null }).eq('id', id).eq('user_id', userId)
      if (error) falha('desfazer a decisão', error)
    },

    async apagarAntigos(userId, antesDe) {
      // Decidido antes do limite, ou sem decisão e já vencido antes do limite. Pendente válido nunca é apagado.
      const { error } = await db.from('muse_pedidos').delete().eq('user_id', userId).or(`decidido_em.lt.${antesDe},and(decisao.is.null,expira_em.lt.${antesDe})`)
      if (error) falha('apagar os pedidos antigos', error)
    },

    async compromisso(casaId, id): Promise<CompromissoVisto | null> {
      const { data, error } = await db.from('quadro_compromissos').select('titulo, dia, hora_inicio, hora_fim, local, origem').eq('casa_id', casaId).eq('id', id).maybeSingle()
      if (error) falha('ler o compromisso', error)
      if (!data) return null
      return {
        titulo: String(data.titulo),
        dia: String(data.dia),
        horaInicio: hhmm((data.hora_inicio as string | null) ?? null),
        horaFim: hhmm((data.hora_fim as string | null) ?? null),
        local: data.local === null ? null : String(data.local),
        origem: data.origem === 'muse' ? 'muse' : null,
      }
    },
  }
}
