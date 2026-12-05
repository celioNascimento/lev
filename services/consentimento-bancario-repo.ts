import type { SupabaseClient } from '@supabase/supabase-js'
import { VERSAO_DOCUMENTOS } from '@/lib/legal/versoes'
import type { ConsentimentoBancarioDeps } from './consentimento-bancario'

// Tudo com o cliente de SERVIÇO: a tabela `consentimentos` não tem política para o navegador. Quem chama já conferiu o login e a casa.

function falha(acao: string, erro: { message: string }): never {
  throw new Error(`Falha ao ${acao}: ${erro.message}`)
}

export async function gravarConsentimentoDaConexao(servicoDb: SupabaseClient, usuarioId: string, conexaoId: string): Promise<void> {
  const { error } = await servicoDb.from('consentimentos').insert({ user_id: usuarioId, tipo: 'open_finance', versao: VERSAO_DOCUMENTOS, origem: 'conexao_bancaria', conexao_id: conexaoId })
  // 23505 = a pessoa já tem consentimento vigente nesta conexão (toque repetido).
  if (error && error.code !== '23505') falha('registrar o consentimento', error)
  const p = await servicoDb.from('conexoes_bancarias').update({ leitura_pausada_em: null }).eq('id', conexaoId)
  if (p.error) falha('voltar a ler a conexão', p.error)
}

export function criarConsentimentoBancarioDeps(servicoDb: SupabaseClient, usuarioId: string, obterCasaId: () => Promise<string | null>): ConsentimentoBancarioDeps {
  return {
    obterCasaId,
    async conexaoDaCasa(casaId, conexaoId) {
      const { data, error } = await servicoDb.from('conexoes_bancarias').select('id').eq('id', conexaoId).eq('casa_id', casaId).maybeSingle()
      if (error) falha('ler a conexão', error)
      return Boolean(data)
    },
    registrar: (conexaoId) => gravarConsentimentoDaConexao(servicoDb, usuarioId, conexaoId),
    async retirar(conexaoId, quando) {
      const p = await servicoDb.from('conexoes_bancarias').update({ leitura_pausada_em: quando.toISOString() }).eq('id', conexaoId)
      if (p.error) falha('pausar a leitura', p.error)
      const r = await servicoDb.from('consentimentos').update({ revogado_em: quando.toISOString() }).eq('conexao_id', conexaoId).eq('tipo', 'open_finance').is('revogado_em', null)
      if (r.error) falha('revogar o consentimento', r.error)
    },
  }
}

// Das conexões dadas, as que têm consentimento vigente (de qualquer pessoa da casa).
export async function conexoesComConsentimento(servicoDb: SupabaseClient, conexaoIds: string[]): Promise<string[]> {
  if (conexaoIds.length === 0) return []
  const { data, error } = await servicoDb.from('consentimentos').select('conexao_id').eq('tipo', 'open_finance').is('revogado_em', null).in('conexao_id', conexaoIds)
  if (error) falha('ler os consentimentos', error)
  return [...new Set((data ?? []).map((l) => String(l.conexao_id)))]
}
