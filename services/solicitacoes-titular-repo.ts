import type { SupabaseClient } from '@supabase/supabase-js'
import type { EstadoDaSolicitacao, TipoDeSolicitacao } from '@/lib/privacidade/solicitacoes'
import type { FilhoDaFamilia, Solicitacao, SolicitacaoNaFila, SolicitacoesRepo } from './solicitacoes-titular'

// Tudo aqui usa o cliente de SERVIÇO: a tabela `solicitacoes_titular` não tem política para o navegador. Quem chama confere o login
// antes (e, na fila, que a conta é a do encarregado) e passa o id da SESSÃO (nunca o do pedido).

const COLUNAS = 'id, user_id, titular_id, tipo, descricao, estado, criada_em, prazo_em, respondida_em, resposta'
// A fila mostra os pedidos mais recentes; passando disso, o encarregado vê um aviso (ver FilaTitular).
export const LIMITE_DA_FILA = 200

type Linha = {
  id: string
  user_id: string | null
  titular_id: string | null
  tipo: string
  descricao: string
  estado: string
  criada_em: string
  prazo_em: string
  respondida_em: string | null
  resposta: string | null
}

function falha(acao: string, erro: { message: string }): never {
  throw new Error(`Falha ao ${acao}: ${erro.message}`)
}

async function nomesDe(db: SupabaseClient, ids: string[]): Promise<Map<string, string>> {
  if (ids.length === 0) return new Map()
  const { data, error } = await db.from('perfis_pessoa').select('user_id, nome').in('user_id', ids)
  if (error) falha('ler os nomes', error)
  return new Map(((data ?? []) as { user_id: string; nome: string }[]).map((p) => [p.user_id, p.nome]))
}

function paraSolicitacao(l: Linha, nomes: Map<string, string>): Solicitacao {
  return {
    id: l.id,
    tipo: l.tipo as TipoDeSolicitacao,
    descricao: l.descricao,
    estado: l.estado as EstadoDaSolicitacao,
    criadaEm: l.criada_em,
    prazoEm: l.prazo_em,
    respondidaEm: l.respondida_em,
    resposta: l.resposta,
    emNomeDe: l.titular_id ? (nomes.get(l.titular_id) ?? 'Filho') : null,
  }
}

export function criarSolicitacoesRepo(db: SupabaseClient): SolicitacoesRepo {
  return {
    async papel(userId) {
      const { data, error } = await db.from('casa_membros').select('papel').eq('user_id', userId)
      if (error) falha('ler o papel', error)
      const papeis = (data ?? []).map((m) => m.papel as string)
      if (papeis.includes('quadro')) return 'quadro'
      if (papeis.includes('filho')) return 'filho'
      return papeis.includes('adulto') ? 'adulto' : null
    },

    async filhosDaFamilia(userId): Promise<FilhoDaFamilia[]> {
      const { data: meus, error } = await db.from('casa_membros').select('casa_id').eq('user_id', userId)
      if (error) falha('ler as casas', error)
      const casaIds = (meus ?? []).map((m) => m.casa_id as string)
      if (casaIds.length === 0) return []
      const { data: familias, error: e2 } = await db.from('casas').select('id').in('id', casaIds).eq('tipo', 'familia')
      if (e2) falha('ler a família', e2)
      const familiaIds = (familias ?? []).map((c) => c.id as string)
      if (familiaIds.length === 0) return []
      const { data: filhos, error: e3 } = await db.from('casa_membros').select('user_id, criado_em').in('casa_id', familiaIds).eq('papel', 'filho').order('criado_em')
      if (e3) falha('ler os filhos', e3)
      const ids = [...new Set((filhos ?? []).map((f) => f.user_id as string))]
      const nomes = await nomesDe(db, ids)
      return ids.map((id) => ({ id, nome: nomes.get(id) ?? null }))
    },

    async doSolicitante(userId) {
      const { data, error } = await db.from('solicitacoes_titular').select(COLUNAS).eq('user_id', userId).order('criada_em', { ascending: false })
      if (error) falha('ler os pedidos', error)
      const linhas = (data ?? []) as Linha[]
      const nomes = await nomesDe(db, [...new Set(linhas.map((l) => l.titular_id).filter((x): x is string => !!x))])
      return linhas.map((l) => paraSolicitacao(l, nomes))
    },

    async contarEmAberto(userId) {
      const { count, error } = await db.from('solicitacoes_titular').select('id', { count: 'exact', head: true }).eq('user_id', userId).in('estado', ['aberta', 'em_andamento'])
      if (error) falha('contar os pedidos em aberto', error)
      return count ?? 0
    },

    async criar(dados) {
      const { error } = await db.from('solicitacoes_titular').insert({
        user_id: dados.userId,
        titular_id: dados.titularId,
        tipo: dados.tipo,
        descricao: dados.descricao,
        prazo_em: dados.prazoEm,
      })
      if (error) falha('registrar o pedido', error)
    },

    async todos(): Promise<SolicitacaoNaFila[]> {
      const { data, error } = await db.from('solicitacoes_titular').select(COLUNAS).order('criada_em', { ascending: false }).limit(LIMITE_DA_FILA)
      if (error) falha('ler a fila de pedidos', error)
      const linhas = (data ?? []) as Linha[]
      const ids = [...new Set(linhas.flatMap((l) => [l.user_id, l.titular_id]).filter((x): x is string => !!x))]
      const nomes = await nomesDe(db, ids)
      const solicitantes = [...new Set(linhas.map((l) => l.user_id).filter((x): x is string => !!x))]
      const emails = new Map<string, string>()
      await Promise.all(
        solicitantes.map(async (id) => {
          const { data: u } = await db.auth.admin.getUserById(id)
          if (u?.user?.email) emails.set(id, u.user.email)
        }),
      )
      return linhas.map((l) => ({
        ...paraSolicitacao(l, nomes),
        solicitanteNome: l.user_id ? (nomes.get(l.user_id) ?? null) : null,
        solicitanteEmail: l.user_id ? (emails.get(l.user_id) ?? null) : null,
      }))
    },

    async estadoDe(id) {
      const { data, error } = await db.from('solicitacoes_titular').select('estado').eq('id', id).maybeSingle()
      if (error) falha('ler o pedido', error)
      return data ? (data.estado as EstadoDaSolicitacao) : null
    },

    async responder(id, dados) {
      const { data, error } = await db
        .from('solicitacoes_titular')
        .update({ estado: dados.estado, resposta: dados.resposta, respondida_por: dados.respondidaPor, respondida_em: dados.respondidaEm })
        .eq('id', id)
        .in('estado', ['aberta', 'em_andamento'])
        .select('id')
      if (error) falha('gravar a resposta', error)
      return (data ?? []).length > 0
    },
  }
}
