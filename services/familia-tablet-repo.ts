import type { SupabaseClient } from '@supabase/supabase-js'
import { cadastroAberto } from '@/lib/familia/chave'
import { MARCA_DO_TABLET } from '@/lib/familia/tablet'
import type { TabletRepo } from './familia-tablet'
import { contextoGestaoDaPessoa, criarGestaoRepo } from './familia-gestao-repo'

// Quem gera o código e desliga é conferido pelo contexto (cliente do usuário, RLS); as gravações e a parte pública usam o cliente de SERVIÇO.

function falha(acao: string, erro: { message: string }): never {
  throw new Error(`Falha ao ${acao}: ${erro.message}`)
}

export function criarTabletRepo(usuarioDb: SupabaseClient | null, servicoDb: SupabaseClient, usuarioId: string | null): TabletRepo {
  return {
    aberto: () => cadastroAberto(),
    async contexto() {
      if (!usuarioDb || !usuarioId) return null
      return contextoGestaoDaPessoa(usuarioDb, usuarioId)
    },
    async membros(casaId) {
      if (!usuarioDb || !usuarioId) return []
      return criarGestaoRepo(usuarioDb, servicoDb, usuarioId).membros(casaId)
    },
    async contarCodigosAtivos(casaId, agora) {
      const { count, error } = await servicoDb.from('casa_tablet_codigos').select('id', { count: 'exact', head: true }).eq('casa_id', casaId).is('usado_em', null).is('revogado_em', null).gt('expira_em', agora.toISOString())
      if (error) falha('contar os códigos do tablet', error)
      return count ?? 0
    },
    async criarCodigo(casaId, ator, hash, nome, expiraEm) {
      const { error } = await servicoDb.from('casa_tablet_codigos').insert({ casa_id: casaId, criado_por: ator, codigo_hash: hash, nome, expira_em: expiraEm.toISOString() })
      if (error) falha('criar o código do tablet', error)
    },
    async reservar(hash, agora) {
      const { data, error } = await servicoDb
        .from('casa_tablet_codigos')
        .update({ usado_em: agora.toISOString() })
        .eq('codigo_hash', hash)
        .is('usado_em', null)
        .is('revogado_em', null)
        .gt('expira_em', agora.toISOString())
        .select('id, casa_id, nome')
      if (error) falha('reservar o código do tablet', error)
      const l = data?.[0] as { id: string; casa_id: string; nome: string } | undefined
      return l ? { id: l.id, casaId: String(l.casa_id), nome: l.nome } : null
    },
    async liberar(id) {
      const { error } = await servicoDb.from('casa_tablet_codigos').update({ usado_em: null, usado_por: null }).eq('id', id)
      if (error) falha('devolver o código do tablet', error)
    },
    async criarLogin(email, senha) {
      const { data, error } = await servicoDb.auth.admin.createUser({ email, password: senha, email_confirm: true, app_metadata: { [MARCA_DO_TABLET]: true } })
      if (error) return { erro: error.code === 'email_exists' || error.code === 'user_already_exists' ? 'login_em_uso' : 'falha' }
      return { userId: data.user.id }
    },
    async apagarLogin(userId) {
      const { error } = await servicoDb.auth.admin.deleteUser(userId)
      if (error) falha('apagar o login incompleto do tablet', error)
    },
    async concluir(codigoId, userId) {
      const { error } = await servicoDb.rpc('tablet_concluir', { p_codigo: codigoId, p_user: userId })
      if (error) falha('concluir o pareamento', error)
    },
    async desligar(casaId, ator, alvo) {
      // Primeiro tira da família (o acesso acaba na hora, pelo banco); depois apaga o login, o que também encerra a sessão do tablet.
      const { error } = await servicoDb.rpc('gerir_desligar_tablet', { p_casa: casaId, p_ator: ator, p_alvo: alvo })
      if (error) falha('desligar o tablet', error)
      const { error: e2 } = await servicoDb.auth.admin.deleteUser(alvo)
      // Sem família, esse login já não enxerga nada. Se não deu para apagar agora, não desfaz o desligamento.
      if (e2) console.error('Tablet desligado, mas o login não foi apagado:', e2.message)
    },
  }
}
