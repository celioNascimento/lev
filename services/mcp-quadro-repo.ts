import type { SupabaseClient } from '@supabase/supabase-js'
import type { QuadroDoClaude } from './mcp-quadro'
import { criarComprasRepo, criarLembretesRepo, criarTarefasRepo, listarMembrosPeloServico } from './quadro-repo'

// Os repositórios do Quadro para o conector do Claude (docs/passagem-mcp.md, PR 5). Cliente de SERVIÇO: o token OAuth não traz o
// 2º fator que o RLS do Quadro exige. Por isso a casa e o papel vêm da conexão já conferida (mcp-acesso.ts: adulto, com código, da casa
// Família), e todas as gravações do quadro-repo já levam a casa em toda condição. Membros pelo serviço (a função do banco depende do login).

const falha = (acao: string, erro: { message: string }): never => {
  throw new Error(`Falha ao ${acao}: ${erro.message}`)
}

export function criarQuadroDoClaude(admin: SupabaseClient, conexaoId: string, casaId: string): QuadroDoClaude {
  const contexto = async () => ({ casaId, papel: 'adulto' as const })
  const membros = (c: string) => listarMembrosPeloServico(admin, c)
  return {
    compras: { ...criarComprasRepo(admin, admin), contexto },
    tarefas: { ...criarTarefasRepo(admin, admin), contexto, membros },
    lembretes: { ...criarLembretesRepo(admin, admin), contexto, membros },

    async itemDaCasa(id) {
      const { data, error } = await admin.from('quadro_compras').select('id').eq('casa_id', casaId).eq('id', id).maybeSingle()
      if (error) falha('ler o item da lista', error)
      return data !== null
    },

    async contarEscrita() {
      const { data, error } = await admin.rpc('mcp_contar_escrita', { p_conexao: conexaoId })
      if (error) falha('contar as mudanças no Quadro', error)
      return typeof data === 'number' ? data : Number.POSITIVE_INFINITY
    },
  }
}
