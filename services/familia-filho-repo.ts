import { createClient, type SupabaseClient } from '@supabase/supabase-js'
import { cadastroAberto } from '@/lib/familia/chave'
import { AVISO_TROCAR_SENHA, precisaTrocarSenha } from '@/lib/familia/filho'
import { MARCA_DO_ACEITE } from '@/lib/legal/aceite'
import { VERSAO_DOCUMENTOS } from '@/lib/legal/versoes'
import { lerConfigSupabase } from '@/lib/env'
import { registrarAceiteNaTabela } from './aceite-repo'
import type { FilhoRepo, PrimeiraSenhaRepo } from './familia-filho'
import { contextoGestaoDaPessoa, criarGestaoRepo } from './familia-gestao-repo'

// Tudo aqui usa o cliente de SERVIÇO depois de o contexto confirmar, pelo login, que quem pede é adulto autorizado.

const BLOQUEIO_DO_DORMENTE = '876000h' // ~100 anos

function falha(acao: string, erro: { message: string }): never {
  throw new Error(`Falha ao ${acao}: ${erro.message}`)
}

export function criarFilhoRepo(usuarioDb: SupabaseClient, servicoDb: SupabaseClient, usuarioId: string): FilhoRepo {
  const gestao = criarGestaoRepo(usuarioDb, servicoDb, usuarioId)
  return {
    aberto: () => cadastroAberto(),
    contexto: () => contextoGestaoDaPessoa(usuarioDb, usuarioId),
    membros: (casaId) => gestao.membros(casaId),
    async criarLogin(email, senha) {
      const { data, error } = await servicoDb.auth.admin.createUser({ email, password: senha, email_confirm: true, app_metadata: { [AVISO_TROCAR_SENHA]: true, [MARCA_DO_ACEITE]: VERSAO_DOCUMENTOS } })
      if (error) return { erro: error.code === 'email_exists' || error.code === 'user_already_exists' ? 'login_em_uso' : 'falha' }
      return { userId: data.user.id }
    },
    async apagarLogin(userId) {
      const { error } = await servicoDb.auth.admin.deleteUser(userId)
      if (error) falha('apagar o acesso incompleto', error)
    },
    async concluir(casaId, ator, userId, nome) {
      const { error } = await servicoDb.rpc('filho_cadastrar', { p_casa: casaId, p_ator: ator, p_user: userId, p_nome: nome })
      if (error) falha('cadastrar o filho', error)
    },
    async registrarAceiteDoResponsavel(userId, responsavelId) {
      await registrarAceiteNaTabela(servicoDb, { userId, tipo: 'responsavel_menor', versao: VERSAO_DOCUMENTOS, origem: 'cadastro_filho', responsavelId })
    },
    async redefinirAcesso(userId, senha) {
      const { data, error } = await servicoDb.auth.admin.updateUserById(userId, { password: senha, app_metadata: { [AVISO_TROCAR_SENHA]: true } })
      if (error) falha('trocar a senha do filho', error)
      const { data: fatores, error: e2 } = await servicoDb.auth.admin.mfa.listFactors({ userId })
      if (e2) falha('ler os aparelhos do filho', e2)
      for (const f of fatores?.factors ?? []) {
        const { error: e3 } = await servicoDb.auth.admin.mfa.deleteFactor({ id: f.id, userId })
        if (e3) falha('tirar o aparelho do filho', e3)
      }
      return data.user.email ?? ''
    },
    async criarLoginDormente(email, senha) {
      // ban_duration muito longo = login bloqueado até "dar acesso" (que tira o bloqueio).
      const { data, error } = await servicoDb.auth.admin.createUser({ email, password: senha, email_confirm: true, ban_duration: BLOQUEIO_DO_DORMENTE, app_metadata: { [AVISO_TROCAR_SENHA]: true, [MARCA_DO_ACEITE]: VERSAO_DOCUMENTOS } })
      if (error) return { erro: error.code === 'email_exists' || error.code === 'user_already_exists' ? 'login_em_uso' : 'falha' }
      return { userId: data.user.id }
    },
    async concluirDormente(casaId, ator, userId, nome) {
      const { error } = await servicoDb.rpc('filho_cadastrar_dormente', { p_casa: casaId, p_ator: ator, p_user: userId, p_nome: nome })
      if (error) falha('cadastrar o filho sem acesso', error)
    },
    async liberarLogin(userId, senha) {
      const { data, error } = await servicoDb.auth.admin.updateUserById(userId, { password: senha, ban_duration: 'none', app_metadata: { [AVISO_TROCAR_SENHA]: true } })
      if (error) falha('liberar o acesso do filho', error)
      return data.user.email ?? ''
    },
    async bloquearLogin(userId) {
      const { error } = await servicoDb.auth.admin.updateUserById(userId, { ban_duration: BLOQUEIO_DO_DORMENTE })
      if (error) falha('bloquear o acesso do filho', error)
    },
    async concluirAcesso(casaId, ator, userId) {
      const { error } = await servicoDb.rpc('filho_dar_acesso', { p_casa: casaId, p_ator: ator, p_user: userId })
      if (error) falha('dar o acesso ao filho', error)
    },
    async registrar(casaId, ator, alvoId, alvoNome, acao) {
      const { error } = await servicoDb.from('casa_registro').insert({ casa_id: casaId, ator_id: ator, alvo_id: alvoId, alvo_nome: alvoNome, acao })
      if (error) falha('registrar a mudança', error)
    },
  }
}

export function criarPrimeiraSenhaRepo(servicoDb: SupabaseClient): PrimeiraSenhaRepo {
  return {
    async precisaTrocar(userId) {
      const { data, error } = await servicoDb.auth.admin.getUserById(userId)
      if (error) falha('ler a conta', error)
      return precisaTrocarSenha(data.user?.app_metadata)
    },
    async igualAAtual(userId, senha) {
      const { data, error } = await servicoDb.auth.admin.getUserById(userId)
      if (error || !data.user?.email) falha('ler a conta', error ?? { message: 'sem e-mail' })
      // Cliente descartável, sem guardar sessão: só testa se a senha entra.
      const { url, chavePublica } = lerConfigSupabase()
      const teste = createClient(url, chavePublica, { auth: { persistSession: false, autoRefreshToken: false } })
      const { error: e2 } = await teste.auth.signInWithPassword({ email: data.user.email as string, password: senha })
      return !e2
    },
    async definir(userId, senha) {
      const { error } = await servicoDb.auth.admin.updateUserById(userId, { password: senha, app_metadata: { [AVISO_TROCAR_SENHA]: false } })
      if (error) falha('gravar a senha nova', error)
    },
  }
}
