import type { SupabaseClient } from '@supabase/supabase-js'
import { temVariosEspacos } from '@/lib/espaco/espaco'
import type { DestinoMover } from './mover-espaco'
import type { MoverProjetoRepo } from './mover-projeto'
import { listarCasas } from './casas-repo'

// `usuarioDb`: o login da pessoa (RLS, só os espaços dela). `servicoDb`: chave de serviço, só para chamar a função de mover.
export function criarMoverProjetoRepo(usuarioDb: SupabaseClient, servicoDb: SupabaseClient): MoverProjetoRepo {
  return {
    listarCasas: () => listarCasas(usuarioDb),
    async casaDoProjeto(projetoId) {
      const { data, error } = await usuarioDb.from('projetos').select('casa_id').eq('id', projetoId).maybeSingle()
      if (error) throw new Error(`Falha ao ler o projeto: ${error.message}`)
      return data ? String(data.casa_id) : null
    },
    async chamar(projetoId, destinoCasaId, executar) {
      const { data, error } = await servicoDb.rpc('mover_projeto_de_espaco', { p_projeto: projetoId, p_destino: destinoCasaId, p_executar: executar })
      if (error) {
        // Só as mensagens que escrevemos ("LEV: ...") vão para a tela; o resto é detalhe interno.
        const msg = error.message ?? ''
        if (msg.startsWith('LEV:')) return { ok: false, erro: msg.slice(4).trim() }
        throw new Error(`Falha ao mover o projeto: ${msg}`)
      }
      return { ok: true, dados: (data ?? {}) as Record<string, unknown> }
    },
  }
}

// Onde o projeto está hoje e se a pessoa tem os dois espaços (sem os dois, não há para onde mover).
export async function espacoDoProjeto(usuarioDb: SupabaseClient, projetoId: string): Promise<{ espaco: DestinoMover; temEspacos: boolean } | null> {
  const [casas, { data, error }] = await Promise.all([listarCasas(usuarioDb), usuarioDb.from('projetos').select('casa_id').eq('id', projetoId).maybeSingle()])
  if (error) throw new Error(`Falha ao ler o projeto: ${error.message}`)
  if (!data) return null
  const casa = casas.find((c) => c.id === String(data.casa_id))
  if (!casa) return null
  return {
    espaco: casa.tipo === 'pessoal' ? 'meu' : 'familia',
    temEspacos: temVariosEspacos(casas),
  }
}
