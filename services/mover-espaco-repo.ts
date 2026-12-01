import type { SupabaseClient } from '@supabase/supabase-js'
import { listarCasas } from './casas-repo'
import type { MoverEspacoRepo } from './mover-espaco'

export type ContaDeEspaco = { id: string; nome: string; tipo: string; finalNumero: string | null; casaId: string }

// `usuarioDb`: o login da pessoa (RLS, só os espaços dela). `servicoDb`: chave de serviço, só para chamar a função de mover.
export function criarMoverEspacoRepo(usuarioDb: SupabaseClient, servicoDb: SupabaseClient): MoverEspacoRepo {
  return {
    listarCasas: () => listarCasas(usuarioDb),
    async casaDaConta(contaId) {
      const { data, error } = await usuarioDb.from('contas_bancarias').select('casa_id').eq('id', contaId).maybeSingle()
      if (error) throw new Error(`Falha ao ler a conta: ${error.message}`)
      return data ? String(data.casa_id) : null
    },
    async chamar(contaId, destinoCasaId, executar) {
      const { data, error } = await servicoDb.rpc('mover_conta_de_espaco', { p_conta: contaId, p_destino: destinoCasaId, p_executar: executar })
      if (error) {
        // Só as mensagens que escrevemos ("LEV: ...") vão para a tela; o resto é detalhe interno.
        const msg = error.message ?? ''
        if (msg.startsWith('LEV:')) return { ok: false, erro: msg.slice(4).trim() }
        throw new Error(`Falha ao mover a conta: ${msg}`)
      }
      return { ok: true, dados: (data ?? {}) as Record<string, unknown> }
    },
  }
}

// Contas e cartões de todos os espaços da pessoa (não só o espaço ativo): é a lista de onde mover.
export async function listarContasDeTodosOsEspacos(usuarioDb: SupabaseClient): Promise<ContaDeEspaco[]> {
  const { data, error } = await usuarioDb.from('contas_bancarias').select('id, nome, tipo, final_numero, casa_id').order('nome')
  if (error) throw new Error(`Falha ao ler as contas: ${error.message}`)
  return (data ?? []).map((c) => ({ id: String(c.id), nome: String(c.nome), tipo: String(c.tipo), finalNumero: c.final_numero ? String(c.final_numero) : null, casaId: String(c.casa_id) }))
}
