import type { SupabaseClient } from '@supabase/supabase-js'
import { cadastroAberto } from '@/lib/familia/chave'
import { MARCA_DO_ACEITE } from '@/lib/legal/aceite'
import { VERSAO_DOCUMENTOS } from '@/lib/legal/versoes'
import type { Convite } from '@/lib/familia/convite'
import { TABELA_AUSENTE } from './contas-a-pagar-repo'
import type { ConviteRepo } from './familia-convite'
import { registrarAceiteNaTabela } from './aceite-repo'
import { contextoGestaoDaPessoa } from './familia-gestao-repo'

// A pessoa que cria e cancela é conferida pelo contexto (cliente do usuário, RLS); as gravações e a parte pública usam o cliente de SERVIÇO.

function falha(acao: string, erro: { message: string }): never {
  throw new Error(`Falha ao ${acao}: ${erro.message}`)
}

type Linha = { id: string; casa_id?: string; nome: string; expira_em: string; usado_em: string | null; revogado_em: string | null; criado_em?: string }

export function criarConviteRepo(usuarioDb: SupabaseClient | null, servicoDb: SupabaseClient, usuarioId: string | null): ConviteRepo {
  return {
    aberto: () => cadastroAberto(),
    async contexto() {
      if (!usuarioDb || !usuarioId) return null
      return contextoGestaoDaPessoa(usuarioDb, usuarioId)
    },
    async contarAtivos(casaId, agora) {
      const { count, error } = await servicoDb.from('casa_convites').select('id', { count: 'exact', head: true }).eq('casa_id', casaId).is('usado_em', null).is('revogado_em', null).gt('expira_em', agora.toISOString())
      if (error) falha('contar os convites', error)
      return count ?? 0
    },
    async criar(casaId, ator, hash, nome, expiraEm) {
      const { error } = await servicoDb.from('casa_convites').insert({ casa_id: casaId, criado_por: ator, codigo_hash: hash, nome, expira_em: expiraEm.toISOString() })
      if (error) falha('criar o convite', error)
      const { error: e2 } = await servicoDb.from('casa_registro').insert({ casa_id: casaId, ator_id: ator, alvo_nome: nome, acao: 'criou_convite' })
      if (e2) falha('registrar o convite', e2)
    },
    async listar(casaId) {
      if (!usuarioDb) return []
      const { data, error } = await usuarioDb.from('casa_convites').select('id, nome, expira_em, usado_em, revogado_em, criado_em').eq('casa_id', casaId).order('criado_em', { ascending: false }).limit(50)
      if (error) {
        if (error.code && TABELA_AUSENTE.has(error.code)) return []
        falha('ler os convites', error)
      }
      return ((data ?? []) as Linha[]).map((l): Convite => ({ id: l.id, nome: l.nome, expiraEm: l.expira_em, usadoEm: l.usado_em, revogadoEm: l.revogado_em, criadoEm: l.criado_em ?? '' }))
    },
    async revogar(casaId, ator, id) {
      const { data, error } = await servicoDb.from('casa_convites').update({ revogado_em: new Date().toISOString() }).eq('casa_id', casaId).eq('id', id).is('usado_em', null).is('revogado_em', null).select('nome')
      if (error) falha('cancelar o convite', error)
      if (!data || data.length === 0) return false
      const { error: e2 } = await servicoDb.from('casa_registro').insert({ casa_id: casaId, ator_id: ator, alvo_nome: String(data[0].nome), acao: 'revogou_convite' })
      if (e2) falha('registrar o cancelamento', e2)
      return true
    },
    async consultar(hash) {
      const { data, error } = await servicoDb.from('casa_convites').select('id, casa_id, nome, expira_em, usado_em, revogado_em').eq('codigo_hash', hash).maybeSingle()
      if (error) falha('ler o convite', error)
      if (!data) return null
      const l = data as Linha
      return { id: l.id, casaId: String(l.casa_id), nome: l.nome, expiraEm: l.expira_em, usadoEm: l.usado_em, revogadoEm: l.revogado_em }
    },
    async reservar(hash, agora) {
      const { data, error } = await servicoDb
        .from('casa_convites')
        .update({ usado_em: agora.toISOString() })
        .eq('codigo_hash', hash)
        .is('usado_em', null)
        .is('revogado_em', null)
        .gt('expira_em', agora.toISOString())
        .select('id, casa_id, nome')
      if (error) falha('reservar o convite', error)
      const l = data?.[0] as Linha | undefined
      return l ? { id: l.id, casaId: String(l.casa_id), nome: l.nome } : null
    },
    async liberar(id) {
      const { error } = await servicoDb.from('casa_convites').update({ usado_em: null, usado_por: null }).eq('id', id)
      if (error) falha('devolver o convite', error)
    },
    async criarUsuario(email, senha) {
      const { data, error } = await servicoDb.auth.admin.createUser({ email, password: senha, email_confirm: true, app_metadata: { [MARCA_DO_ACEITE]: VERSAO_DOCUMENTOS } })
      if (error) {
        if (error.code === 'email_exists' || error.code === 'user_already_exists') return { erro: 'email_em_uso' }
        if (error.code === 'weak_password') return { erro: 'senha_fraca' }
        return { erro: 'falha' }
      }
      return { userId: data.user.id }
    },
    async apagarUsuario(userId) {
      const { error } = await servicoDb.auth.admin.deleteUser(userId)
      if (error) falha('apagar a conta incompleta', error)
    },
    async registrarAceite(userId) {
      await registrarAceiteNaTabela(servicoDb, { userId, tipo: 'termos_privacidade', versao: VERSAO_DOCUMENTOS, origem: 'convite' })
    },
    async concluir(conviteId, userId, nome) {
      const { error } = await servicoDb.rpc('convite_concluir', { p_convite: conviteId, p_user: userId, p_nome: nome })
      if (error) falha('concluir o convite', error)
    },
  }
}
