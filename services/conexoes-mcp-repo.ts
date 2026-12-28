import type { SupabaseClient } from '@supabase/supabase-js'
import { permissaoDaConexao } from '@/lib/mcp/permissao'
import { criarChavesRepo } from './chaves-muse-repo'
import type { ConexoesRepo, DetalhesDoPedido, LinhaDaConexao, OAuthDoUsuario } from './conexoes-mcp'

// Banco das conexões (conexoes_mcp) com o cliente de SERVIÇO: a tabela não tem política para o navegador. Quem chama confere a
// sessão antes e passa o id dela, nunca o do pedido. Papel, casa e conta reaproveitam as mesmas leituras da chave do Muse.

const COLUNAS = 'id, user_id, casa_id, client_id, nome_do_cliente, host_do_retorno, permissao, criada_em, ultimo_uso_em, desligada_em'

type Linha = {
  id: string
  user_id: string
  casa_id: string
  client_id: string
  nome_do_cliente: string
  host_do_retorno: string
  permissao: string
  criada_em: string
  ultimo_uso_em: string | null
  desligada_em: string | null
}

const paraLinha = (l: Linha): LinhaDaConexao => ({
  id: l.id,
  userId: l.user_id,
  casaId: l.casa_id,
  clientId: l.client_id,
  nomeDoCliente: l.nome_do_cliente,
  hostDoRetorno: l.host_do_retorno,
  // Valor desconhecido vira "leitura": a conexão nunca ganha poder por engano.
  permissao: permissaoDaConexao(l.permissao),
  criadaEm: l.criada_em,
  ultimoUsoEm: l.ultimo_uso_em,
  desligadaEm: l.desligada_em,
})

function falha(acao: string, erro: { message: string }): never {
  throw new Error(`Falha ao ${acao}: ${erro.message}`)
}

export function criarConexoesRepo(db: SupabaseClient): ConexoesRepo {
  const pessoas = criarChavesRepo(db)
  return {
    async ativaDe(userId, clientId) {
      const { data, error } = await db.from('conexoes_mcp').select(COLUNAS).eq('user_id', userId).eq('client_id', clientId).is('desligada_em', null).maybeSingle()
      if (error) falha('ler a conexão', error)
      return data ? paraLinha(data as Linha) : null
    },

    async porId(id) {
      const { data, error } = await db.from('conexoes_mcp').select(COLUNAS).eq('id', id).maybeSingle()
      if (error) falha('ler a conexão', error)
      return data ? paraLinha(data as Linha) : null
    },

    async ativasDe(userId) {
      const { data, error } = await db.from('conexoes_mcp').select(COLUNAS).eq('user_id', userId).is('desligada_em', null).order('criada_em', { ascending: false })
      if (error) falha('ler as conexões', error)
      return ((data ?? []) as Linha[]).map(paraLinha)
    },

    async criar(d) {
      const { error } = await db.from('conexoes_mcp').insert({
        user_id: d.userId,
        casa_id: d.casaId,
        client_id: d.clientId,
        nome_do_cliente: d.nomeDoCliente,
        host_do_retorno: d.hostDoRetorno,
        permissao: d.permissao,
      })
      if (error) falha('criar a conexão', error)
    },

    async atualizar(id, d) {
      const { error } = await db.from('conexoes_mcp').update({ nome_do_cliente: d.nomeDoCliente, host_do_retorno: d.hostDoRetorno, permissao: d.permissao }).eq('id', id).is('desligada_em', null)
      if (error) falha('atualizar a conexão', error)
    },

    async marcarDesligada(id, quando) {
      const { error } = await db.from('conexoes_mcp').update({ desligada_em: quando }).eq('id', id).is('desligada_em', null)
      if (error) falha('desligar a conexão', error)
    },

    async apagarDesligadasAntes(userId, antesDe) {
      const { error } = await db.from('conexoes_mcp').delete().eq('user_id', userId).lt('desligada_em', antesDe)
      if (error) falha('apagar conexões antigas', error)
    },

    async contarChamada(conexaoId) {
      const { data, error } = await db.rpc('mcp_contar_chamada', { p_conexao: conexaoId })
      if (error) falha('contar a chamada', error)
      return typeof data === 'number' ? data : Number.NaN
    },

    async gravarUso(conexaoId, quando) {
      const { error } = await db.from('conexoes_mcp').update({ ultimo_uso_em: quando }).eq('id', conexaoId)
      if (error) falha('gravar o último uso', error)
    },

    papel: (userId) => pessoas.papel(userId),
    casaFamiliaDoAdulto: (userId) => pessoas.casaFamiliaDoAdulto(userId),
    metadadosDaConta: (userId) => pessoas.metadadosDaConta(userId),
  }
}

// O servidor OAuth do Supabase, com a SESSÃO da própria pessoa (cliente do servidor com os cookies). Nunca com a chave de serviço.
// Erro da biblioteca vira nulo/falso; quem chama responde uma mensagem curta, sem detalhe.
export function criarOAuthDoUsuario(db: SupabaseClient): OAuthDoUsuario {
  return {
    async detalhes(authorizationId): Promise<DetalhesDoPedido | null> {
      const { data, error } = await db.auth.oauth.getAuthorizationDetails(authorizationId)
      if (error || !data) return null
      if ('authorization_id' in data) return { tipo: 'pedido', authorizationId: data.authorization_id, clientId: data.client?.id ?? '', nome: data.client?.name, redirectUri: data.redirect_uri }
      return typeof data.redirect_url === 'string' ? { tipo: 'ja-aprovado', url: data.redirect_url } : null
    },

    async aprovar(authorizationId) {
      const { data, error } = await db.auth.oauth.approveAuthorization(authorizationId, { skipBrowserRedirect: true })
      return error || typeof data?.redirect_url !== 'string' ? null : data.redirect_url
    },

    async recusar(authorizationId) {
      const { data, error } = await db.auth.oauth.denyAuthorization(authorizationId, { skipBrowserRedirect: true })
      return error || typeof data?.redirect_url !== 'string' ? null : data.redirect_url
    },

    async revogar(clientId) {
      const { error } = await db.auth.oauth.revokeGrant({ clientId })
      return !error
    },
  }
}
