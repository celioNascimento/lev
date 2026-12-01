import type { SupabaseClient } from '@supabase/supabase-js'
import { listarCasas } from './casas-repo'
import type { MoverInvestimentoRepo } from './mover-investimento'

export type InvestimentoDeEspaco = { id: string; nome: string; tipo: string; subtipo: string | null; casaId: string }

// `usuarioDb`: o login da pessoa (RLS, só os espaços dela). `servicoDb`: chave de serviço, só para chamar a função de mover.
export function criarMoverInvestimentoRepo(usuarioDb: SupabaseClient, servicoDb: SupabaseClient): MoverInvestimentoRepo {
  return {
    listarCasas: () => listarCasas(usuarioDb),
    async casaDoInvestimento(investimentoId) {
      const { data, error } = await usuarioDb.from('investimentos').select('casa_id').eq('id', investimentoId).maybeSingle()
      if (error) throw new Error(`Falha ao ler o investimento: ${error.message}`)
      return data ? String(data.casa_id) : null
    },
    async chamar(investimentoId, destinoCasaId, executar) {
      const { data, error } = await servicoDb.rpc('mover_investimento_de_espaco', { p_investimento: investimentoId, p_destino: destinoCasaId, p_executar: executar })
      if (error) {
        // Só as mensagens que escrevemos ("LEV: ...") vão para a tela; o resto é detalhe interno.
        const msg = error.message ?? ''
        if (msg.startsWith('LEV:')) return { ok: false, erro: msg.slice(4).trim() }
        throw new Error(`Falha ao mover o investimento: ${msg}`)
      }
      return { ok: true, dados: (data ?? {}) as Record<string, unknown> }
    },
  }
}

// Investimentos de todos os espaços da pessoa (não só o espaço ativo): é a lista de onde mover.
export async function listarInvestimentosDeTodosOsEspacos(usuarioDb: SupabaseClient): Promise<InvestimentoDeEspaco[]> {
  const { data, error } = await usuarioDb.from('investimentos').select('id, nome, tipo, subtipo, casa_id').order('nome')
  if (error) throw new Error(`Falha ao ler os investimentos: ${error.message}`)
  return (data ?? []).map((i) => ({ id: String(i.id), nome: String(i.nome), tipo: String(i.tipo), subtipo: i.subtipo ? String(i.subtipo) : null, casaId: String(i.casa_id) }))
}
