import type { SupabaseClient } from '@supabase/supabase-js'
import { aceiteEmDia, MARCA_DO_ACEITE } from '@/lib/legal/aceite'
import type { AceiteRepo, NovoAceite } from './aceite'
import { contextoGestaoDaPessoa } from './familia-gestao-repo'
import { listarMembrosPeloServico } from './quadro-repo'

// O contexto da pessoa usa o cliente do USUÁRIO (RLS). Ler e gravar o aceite usa o cliente de SERVIÇO: a tabela não tem política
// para o navegador, e a marca na conta (app_metadata) só a chave de serviço altera.

function falha(acao: string, erro: { message: string }): never {
  throw new Error(`Falha ao ${acao}: ${erro.message}`)
}

export function criarAceiteRepo(usuarioDb: SupabaseClient, servicoDb: SupabaseClient, usuarioId: string): AceiteRepo {
  return {
    contexto: () => contextoGestaoDaPessoa(usuarioDb, usuarioId),
    async filhosSemAceite(casaId, versao) {
      const filhos = (await listarMembrosPeloServico(servicoDb, casaId)).filter((m) => m.papel === 'filho')
      const pendentes = []
      for (const f of filhos) {
        const { data, error } = await servicoDb.auth.admin.getUserById(f.userId)
        if (error) falha('ler a conta do filho', error)
        if (!aceiteEmDia(data.user?.app_metadata, versao)) pendentes.push({ userId: f.userId, nome: f.nome })
      }
      return pendentes
    },
    async registrar(a: NovoAceite) {
      const { error } = await servicoDb.from('consentimentos').insert({
        user_id: a.userId,
        tipo: a.tipo,
        versao: a.versao,
        origem: a.origem,
        responsavel_id: a.responsavelId ?? null,
      })
      // 23505 = esse aceite já existe (toque repetido): a prova já está lá.
      if (error && error.code !== '23505') falha('registrar o aceite', error)
    },
    async marcar(userId, versao) {
      const { error } = await servicoDb.auth.admin.updateUserById(userId, { app_metadata: { [MARCA_DO_ACEITE]: versao } })
      if (error) falha('marcar o aceite na conta', error)
    },
  }
}

// Usado no cadastro: grava só a prova (a marca já nasce com a conta). Para o convite e para o filho.
export async function registrarAceiteNaTabela(servicoDb: SupabaseClient, a: NovoAceite): Promise<void> {
  const { error } = await servicoDb.from('consentimentos').insert({
    user_id: a.userId,
    tipo: a.tipo,
    versao: a.versao,
    origem: a.origem,
    responsavel_id: a.responsavelId ?? null,
  })
  if (error && error.code !== '23505') falha('registrar o aceite', error)
}
