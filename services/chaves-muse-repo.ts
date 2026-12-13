import type { SupabaseClient } from '@supabase/supabase-js'
import { escopoDaChave } from '@/lib/muse/agenda-pedidos'
import type { ChavesRepo, LinhaDaChave, PapelDaPessoa } from './chaves-muse'

// Tudo aqui usa o cliente de SERVIÇO: a tabela `chaves_muse` não tem política para o navegador. Quem chama confere o login
// (ou o hash da chave) antes e passa o id da sessão/da chave, nunca o do pedido.

const COLUNAS = 'id, user_id, casa_id, nome, prefixo, hash, escopo, criada_em, expira_em, ultimo_uso_em, revogada_em'

type Linha = {
  id: string
  user_id: string
  casa_id: string
  nome: string
  prefixo: string
  hash: string
  escopo: string
  criada_em: string
  expira_em: string
  ultimo_uso_em: string | null
  revogada_em: string | null
}

const paraLinha = (l: Linha): LinhaDaChave => ({
  id: l.id,
  userId: l.user_id,
  casaId: l.casa_id,
  nome: l.nome,
  prefixo: l.prefixo,
  hash: l.hash,
  // Valor desconhecido vira "leitura": a chave nunca ganha poder por engano.
  escopo: escopoDaChave(l.escopo),
  criadaEm: l.criada_em,
  expiraEm: l.expira_em,
  ultimoUsoEm: l.ultimo_uso_em,
  revogadaEm: l.revogada_em,
})

function falha(acao: string, erro: { message: string }): never {
  // Só a ação e a mensagem do banco: nunca a chave, o hash ou o cabeçalho.
  throw new Error(`Falha ao ${acao}: ${erro.message}`)
}

export function criarChavesRepo(db: SupabaseClient): ChavesRepo {
  return {
    async porHash(hash) {
      const { data, error } = await db.from('chaves_muse').select(COLUNAS).eq('hash', hash).maybeSingle()
      if (error) falha('ler a chave', error)
      return data ? paraLinha(data as Linha) : null
    },

    async porId(id) {
      const { data, error } = await db.from('chaves_muse').select(COLUNAS).eq('id', id).maybeSingle()
      if (error) falha('ler a chave', error)
      return data ? paraLinha(data as Linha) : null
    },

    async deUsuario(userId) {
      const { data, error } = await db.from('chaves_muse').select(COLUNAS).eq('user_id', userId).order('criada_em', { ascending: false })
      if (error) falha('ler as chaves', error)
      return ((data ?? []) as Linha[]).map(paraLinha)
    },

    async criar(dados) {
      const { error } = await db.from('chaves_muse').insert({ user_id: dados.userId, casa_id: dados.casaId, nome: dados.nome, prefixo: dados.prefixo, hash: dados.hash, escopo: dados.escopo, expira_em: dados.expiraEm })
      if (error) falha('criar a chave', error)
    },

    async gravarUso(id, quando) {
      const { error } = await db.from('chaves_muse').update({ ultimo_uso_em: quando }).eq('id', id)
      if (error) falha('gravar o último uso', error)
    },

    async marcarRevogada(id, quando) {
      const { error } = await db.from('chaves_muse').update({ revogada_em: quando }).eq('id', id).is('revogada_em', null)
      if (error) falha('revogar a chave', error)
    },

    async apagarAntigas(userId, antesDe) {
      const { error } = await db.from('chaves_muse').delete().eq('user_id', userId).or(`revogada_em.lt.${antesDe},expira_em.lt.${antesDe}`)
      if (error) falha('limpar as chaves antigas', error)
    },

    async papel(userId): Promise<PapelDaPessoa> {
      const { data, error } = await db.from('casa_membros').select('papel').eq('user_id', userId)
      if (error) falha('ler o papel', error)
      const papeis = (data ?? []).map((m) => m.papel as string)
      if (papeis.includes('quadro')) return 'quadro'
      if (papeis.includes('filho')) return 'filho'
      return papeis.includes('adulto') ? 'adulto' : null
    },

    async casaFamiliaDoAdulto(userId) {
      const { data: meus, error } = await db.from('casa_membros').select('casa_id').eq('user_id', userId).eq('papel', 'adulto')
      if (error) falha('ler as casas', error)
      const ids = (meus ?? []).map((m) => m.casa_id as string)
      if (ids.length === 0) return null
      const { data: familias, error: e2 } = await db.from('casas').select('id').in('id', ids).eq('tipo', 'familia').order('criada_em').limit(1)
      if (e2) falha('ler a família', e2)
      return (familias?.[0]?.id as string | undefined) ?? null
    },

    async contarPedido(chaveId) {
      const { data, error } = await db.rpc('muse_contar_pedido', { p_chave: chaveId })
      if (error) falha('contar o pedido', error)
      return Number(data)
    },

    async metadadosDaConta(userId) {
      const { data, error } = await db.auth.admin.getUserById(userId)
      if (error || !data.user) return null
      return (data.user.app_metadata ?? {}) as Record<string, unknown>
    },
  }
}
