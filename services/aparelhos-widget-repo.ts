import type { SupabaseClient } from '@supabase/supabase-js'
import type { AparelhosRepo, LinhaDoAparelho, PapelDoAparelho } from './aparelhos-widget'

// Tudo aqui usa o cliente de SERVIÇO: a tabela `aparelhos_widget` não tem política para o navegador. Quem chama confere o login
// antes e passa o id da SESSÃO/do token (nunca o do pedido).

const COLUNAS = 'id, user_id, sessao_id, nome, modelo, criado_em, ultimo_acesso_em, revogado_em, revogado_por, aviso_visto_em'

type Linha = {
  id: string
  user_id: string
  sessao_id: string
  nome: string
  modelo: string | null
  criado_em: string
  ultimo_acesso_em: string
  revogado_em: string | null
  revogado_por: string | null
  aviso_visto_em: string | null
}

const paraLinha = (l: Linha): LinhaDoAparelho => ({
  id: l.id,
  userId: l.user_id,
  sessaoId: l.sessao_id,
  nome: l.nome,
  modelo: l.modelo,
  criadoEm: l.criado_em,
  ultimoAcessoEm: l.ultimo_acesso_em,
  revogadoEm: l.revogado_em,
  revogadoPor: l.revogado_por,
  avisoVistoEm: l.aviso_visto_em,
})

function falha(acao: string, erro: { message: string }): never {
  throw new Error(`Falha ao ${acao}: ${erro.message}`)
}

export function criarAparelhosRepo(db: SupabaseClient): AparelhosRepo {
  const nomes = async (ids: string[]): Promise<Map<string, string>> => {
    if (ids.length === 0) return new Map()
    const { data, error } = await db.from('perfis_pessoa').select('user_id, nome').in('user_id', ids)
    if (error) falha('ler os nomes', error)
    return new Map(((data ?? []) as { user_id: string; nome: string }[]).map((p) => [p.user_id, p.nome]))
  }

  return {
    nomes,

    async porSessao(sessaoId) {
      const { data, error } = await db.from('aparelhos_widget').select(COLUNAS).eq('sessao_id', sessaoId).maybeSingle()
      if (error) falha('ler o aparelho', error)
      return data ? paraLinha(data as Linha) : null
    },

    async porId(id) {
      const { data, error } = await db.from('aparelhos_widget').select(COLUNAS).eq('id', id).maybeSingle()
      if (error) falha('ler o aparelho', error)
      return data ? paraLinha(data as Linha) : null
    },

    async ativosDe(userIds) {
      if (userIds.length === 0) return []
      const { data, error } = await db.from('aparelhos_widget').select(COLUNAS).in('user_id', userIds).is('revogado_em', null).order('criado_em')
      if (error) falha('ler os aparelhos', error)
      return ((data ?? []) as Linha[]).map(paraLinha)
    },

    async contarAtivos(userId) {
      const { count, error } = await db.from('aparelhos_widget').select('id', { count: 'exact', head: true }).eq('user_id', userId).is('revogado_em', null)
      if (error) falha('contar os aparelhos', error)
      return count ?? 0
    },

    async criar(dados) {
      const { error } = await db.from('aparelhos_widget').insert({ user_id: dados.userId, sessao_id: dados.sessaoId, nome: dados.nome, modelo: dados.modelo })
      if (error) falha('registrar o aparelho', error)
    },

    async gravarAcesso(id, quando) {
      const { error } = await db.from('aparelhos_widget').update({ ultimo_acesso_em: quando }).eq('id', id)
      if (error) falha('gravar o último acesso', error)
    },

    async marcarRevogado(id, por, quando) {
      const { error } = await db.from('aparelhos_widget').update({ revogado_em: quando, revogado_por: por }).eq('id', id).is('revogado_em', null)
      if (error) falha('revogar o aparelho', error)
    },

    async apagar(id) {
      const { error } = await db.from('aparelhos_widget').delete().eq('id', id)
      if (error) falha('apagar o aparelho', error)
    },

    async apagarRevogadosAntigos(userId, antesDe) {
      const { error } = await db.from('aparelhos_widget').delete().eq('user_id', userId).not('revogado_em', 'is', null).lt('revogado_em', antesDe)
      if (error) falha('limpar os aparelhos antigos', error)
    },

    async avisosPendentes(userId) {
      // Só os revogados por outra pessoa (quem desconecta o próprio aparelho já sabe).
      const { data, error } = await db.from('aparelhos_widget').select(COLUNAS).eq('user_id', userId).not('revogado_em', 'is', null).is('aviso_visto_em', null).neq('revogado_por', userId)
      if (error) falha('ler os avisos', error)
      return ((data ?? []) as Linha[]).map(paraLinha)
    },

    async marcarAvisosVistos(ids, quando) {
      if (ids.length === 0) return
      const { error } = await db.from('aparelhos_widget').update({ aviso_visto_em: quando }).in('id', ids)
      if (error) falha('marcar os avisos como vistos', error)
    },

    async encerrarSessao(userId, sessaoId) {
      const { error } = await db.rpc('encerrar_sessao_widget', { p_user: userId, p_sessao: sessaoId })
      if (error) falha('encerrar a sessão', error)
    },

    async papel(userId): Promise<PapelDoAparelho> {
      const { data, error } = await db.from('casa_membros').select('papel').eq('user_id', userId)
      if (error) falha('ler o papel', error)
      const papeis = (data ?? []).map((m) => m.papel as string)
      if (papeis.includes('quadro')) return 'quadro'
      if (papeis.includes('filho')) return 'filho'
      return papeis.includes('adulto') ? 'adulto' : null
    },

    async pessoasDaFamilia(userId) {
      const { data: meus, error } = await db.from('casa_membros').select('casa_id').eq('user_id', userId)
      if (error) falha('ler as casas', error)
      const casaIds = (meus ?? []).map((m) => m.casa_id as string)
      if (casaIds.length === 0) return []
      const { data: familias, error: e2 } = await db.from('casas').select('id').in('id', casaIds).eq('tipo', 'familia')
      if (e2) falha('ler a família', e2)
      const familiaIds = (familias ?? []).map((c) => c.id as string)
      if (familiaIds.length === 0) return []
      const { data: membros, error: e3 } = await db.from('casa_membros').select('user_id, papel').in('casa_id', familiaIds).in('papel', ['adulto', 'filho']).order('criado_em')
      if (e3) falha('ler as pessoas da família', e3)
      const ids = [...new Set((membros ?? []).map((m) => m.user_id as string))].filter((id) => id !== userId)
      const nomesPorId = await nomes(ids)
      return ids.map((id) => ({ id, nome: nomesPorId.get(id) ?? null }))
    },
  }
}
