import type { SupabaseClient } from '@supabase/supabase-js'
import type { AvisoGravado, CompromissoDoAviso, NovoAviso, TipoDoAviso } from '@/lib/muse/avisos-adultos'
import { RETENCAO_AVISO_DIAS } from '@/lib/muse/avisos-adultos'
import type { AvisosRepo } from './muse-avisos'
import { compromissoDaLinha, COLUNAS_COMPROMISSO, listarMembrosPeloServico } from './quadro-repo'

// Tudo aqui usa o cliente de SERVIÇO: `muse_avisos` não tem política para o navegador. Quem chama já conferiu a chave do Muse
// e passa a pessoa e a casa que vêm do banco, nunca do corpo do pedido.

const COLUNAS = 'id, user_id, compromisso_id, tipo, versao, criado_em, expira_em, entregue_em, titulo, dia, hora_inicio'

type Linha = {
  id: string
  user_id: string
  compromisso_id: string | null
  tipo: string
  versao: number
  criado_em: string
  expira_em: string
  entregue_em: string | null
  titulo: string | null
  dia: string | null
  hora_inicio: string | null
}

const TIPOS: readonly string[] = ['criado', 'alterado', 'cancelado']
// O banco devolve "HH:MM:SS"; o app e o Muse falam "HH:MM".
const hhmm = (h: string | null) => (h ? h.slice(0, 5) : null)

const doBanco = (l: Linha): AvisoGravado => ({
  id: l.id,
  userId: l.user_id,
  compromissoId: l.compromisso_id,
  tipo: (TIPOS.includes(l.tipo) ? l.tipo : 'criado') as TipoDoAviso,
  versao: l.versao,
  criadoEm: new Date(l.criado_em),
  expiraEm: new Date(l.expira_em),
  entregueEm: l.entregue_em ? new Date(l.entregue_em) : null,
  titulo: l.titulo,
  dia: l.dia,
  horaInicio: hhmm(l.hora_inicio),
})

function falha(acao: string, erro: { message: string }): never {
  // Só a ação e a mensagem do banco: nunca o título, o dia nem a pessoa.
  throw new Error(`Falha ao ${acao}: ${erro.message}`)
}

export function criarAvisosRepo(db: SupabaseClient): AvisosRepo {
  return {
    async doCompromisso(compromissoId) {
      const { data, error } = await db.from('muse_avisos').select(COLUNAS).eq('compromisso_id', compromissoId).limit(500)
      if (error) falha('ler os avisos do compromisso', error)
      return ((data ?? []) as Linha[]).map(doBanco)
    },

    async gravar(casaId, novos: readonly NovoAviso[], agora) {
      if (novos.length === 0) return []
      const linhas = novos.map((n) => ({
        user_id: n.userId,
        casa_id: casaId,
        compromisso_id: n.compromissoId,
        tipo: n.tipo,
        versao: n.versao,
        criado_em: agora.toISOString(),
        expira_em: n.expiraEm.toISOString(),
        // O mínimo só existe no cancelado; criado e alterado não guardam texto.
        titulo: n.tipo === 'cancelado' ? (n.minimo?.titulo ?? null) : null,
        dia: n.tipo === 'cancelado' ? (n.minimo?.dia ?? null) : null,
        hora_inicio: n.tipo === 'cancelado' ? (n.minimo?.horaInicio ?? null) : null,
      }))
      // Repetido (mesma pessoa, compromisso e versão) é ignorado, não é erro.
      const { data, error } = await db.from('muse_avisos').upsert(linhas, { onConflict: 'user_id,compromisso_id,versao', ignoreDuplicates: true }).select('id')
      if (error) falha('gravar os avisos', error)
      return (data ?? []).map((l) => String(l.id))
    },

    async apagar(ids) {
      if (ids.length === 0) return
      const { error } = await db.from('muse_avisos').delete().in('id', [...ids])
      if (error) falha('apagar os avisos', error)
    },

    async pendentesDe(userId, casaId, agora) {
      const { data, error } = await db
        .from('muse_avisos')
        .select(COLUNAS)
        .eq('user_id', userId)
        .eq('casa_id', casaId)
        .is('entregue_em', null)
        .gt('expira_em', agora.toISOString())
        .order('criado_em')
        .limit(100)
      if (error) falha('ler os avisos pendentes', error)
      return ((data ?? []) as Linha[]).map(doBanco)
    },

    async compromissos(casaId, ids) {
      const { data, error } = await db.from('quadro_compromissos').select(COLUNAS_COMPROMISSO).eq('casa_id', casaId).in('id', [...ids])
      if (error) falha('ler os compromissos dos avisos', error)
      const mapa = new Map<string, CompromissoDoAviso>()
      for (const l of data ?? []) {
        const c = compromissoDaLinha(l as Record<string, unknown>)
        mapa.set(c.id, { titulo: c.titulo, dia: c.dia, horaInicio: c.horaInicio, horaFim: c.horaFim, local: c.local, criadoPor: c.criadoPor })
      }
      return mapa
    },

    membros: (casaId) => listarMembrosPeloServico(db, casaId),

    async marcarEntregue(userId, casaId, id, agora) {
      const { data, error } = await db.from('muse_avisos').select('id, entregue_em').eq('id', id).eq('user_id', userId).eq('casa_id', casaId).maybeSingle()
      if (error) falha('achar o aviso', error)
      if (!data) return 'nao-achado'
      if (data.entregue_em) return 'ja'
      // Só marca se ainda não estava entregue (duas chamadas ao mesmo tempo: uma ganha, a outra vira "ja").
      const u = await db.from('muse_avisos').update({ entregue_em: agora.toISOString() }).eq('id', id).eq('user_id', userId).is('entregue_em', null).select('id')
      if (u.error) falha('marcar o aviso como entregue', u.error)
      return (u.data ?? []).length > 0 ? 'marcado' : 'ja'
    },

    async paraLimpar(agora) {
      const corte = new Date(agora.getTime() - RETENCAO_AVISO_DIAS * 24 * 60 * 60 * 1000).toISOString()
      const { data, error } = await db.from('muse_avisos').select(COLUNAS).or(`entregue_em.lt.${corte},and(entregue_em.is.null,expira_em.lt.${corte})`).limit(500)
      if (error) falha('ler os avisos antigos', error)
      return ((data ?? []) as Linha[]).map(doBanco)
    },
  }
}
