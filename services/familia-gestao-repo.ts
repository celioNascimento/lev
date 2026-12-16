import type { SupabaseClient } from '@supabase/supabase-js'
import { cadastroAberto } from '@/lib/familia/chave'
import type { EntradaDoRegistro, MembroGestao } from '@/lib/familia/gestao'
import type { PapelQuadro } from '@/lib/quadro/compras'
import { TABELA_AUSENTE } from './contas-a-pagar-repo'
import type { ContextoGestao, GestaoRepo } from './familia-gestao'
import { listarMembrosPeloServico } from './quadro-repo'

// Leituras de contexto e do registro usam o cliente do USUÁRIO (RLS). A lista com a permissão de cada um e as três mudanças
// usam o de SERVIÇO, só depois de contexto() confirmar, pelo login, que quem pede é adulto autorizado.

function falha(acao: string, erro: { message: string }): never {
  throw new Error(`Falha ao ${acao}: ${erro.message}`)
}

const papelDe = (v: unknown): PapelQuadro => (v === 'filho' || v === 'quadro' ? v : 'adulto')

// A família da pessoa, o papel e se ela pode gerir. A pessoa lê só a própria linha de casa_membros (RLS).
export async function contextoGestaoDaPessoa(usuarioDb: SupabaseClient, usuarioId: string): Promise<ContextoGestao | null> {
  const { data, error } = await usuarioDb.rpc('casas_do_quadro')
  if (error) {
    if (error.code && (TABELA_AUSENTE.has(error.code) || error.code === '42883' || error.code === 'PGRST202')) return null
    falha('conferir a família', error)
  }
  const linha = (data as { casa_id: unknown; papel: unknown }[] | null)?.[0]
  if (!linha) return null
  const casaId = String(linha.casa_id)
  const { data: eu, error: e2 } = await usuarioDb.from('casa_membros').select('pode_gerir').eq('casa_id', casaId).eq('user_id', usuarioId).maybeSingle()
  if (e2) {
    if (e2.code === '42703') return { casaId, papel: papelDe(linha.papel), podeGerir: false }
    falha('conferir a permissão', e2)
  }
  return { casaId, papel: papelDe(linha.papel), podeGerir: eu?.pode_gerir === true }
}

export function criarGestaoRepo(usuarioDb: SupabaseClient, servicoDb: SupabaseClient, usuarioId: string): GestaoRepo {
  return {
    aberto: () => cadastroAberto(),
    contexto: () => contextoGestaoDaPessoa(usuarioDb, usuarioId),
    async membros(casaId) {
      const [nomes, { data, error }] = await Promise.all([
        listarMembrosPeloServico(servicoDb, casaId),
        servicoDb.from('casa_membros').select('user_id, pode_gerir, dormente').eq('casa_id', casaId),
      ])
      if (error) falha('ler os membros da família', error)
      const linhas = (data ?? []) as { user_id: string; pode_gerir: boolean; dormente: boolean | null }[]
      const gestor = new Map(linhas.map((m) => [m.user_id, m.pode_gerir === true]))
      const dormentes = new Set(linhas.filter((m) => m.dormente === true).map((m) => m.user_id))
      return nomes.map((m): MembroGestao => ({ userId: m.userId, nome: m.nome, papel: m.papel, podeGerir: gestor.get(m.userId) ?? false, dormente: dormentes.has(m.userId) }))
    },
    async registro(casaId) {
      const { data, error } = await usuarioDb.from('casa_registro').select('id, ator_id, alvo_nome, acao, detalhe, criado_em').eq('casa_id', casaId).order('criado_em', { ascending: false }).limit(50)
      if (error) {
        if (error.code && TABELA_AUSENTE.has(error.code)) return []
        falha('ler o registro da família', error)
      }
      return ((data ?? []) as Record<string, unknown>[]).map((l): EntradaDoRegistro => ({
        id: String(l.id),
        atorId: l.ator_id ? String(l.ator_id) : null,
        alvoNome: l.alvo_nome ? String(l.alvo_nome) : null,
        acao: String(l.acao),
        detalhe: l.detalhe ? String(l.detalhe) : null,
        criadoEm: String(l.criado_em),
      }))
    },
    async temSegundoFator(userId) {
      const { data, error } = await servicoDb.auth.admin.mfa.listFactors({ userId })
      if (error) falha('conferir o segundo fator', error)
      return (data?.factors ?? []).some((f) => f.status === 'verified')
    },
    async remover(casaId, ator, alvo, alvoNome) {
      const { error } = await servicoDb.rpc('gerir_remover_membro', { p_casa: casaId, p_ator: ator, p_alvo: alvo, p_alvo_nome: alvoNome })
      if (error) falha('tirar a pessoa da família', error)
    },
    async apagarLogin(userId) {
      const { error } = await servicoDb.auth.admin.deleteUser(userId)
      if (error) falha('apagar o acesso do filho', error)
    },
    async mudarParaAdulto(casaId, ator, alvo, alvoNome) {
      const { error } = await servicoDb.rpc('gerir_mudar_papel', { p_casa: casaId, p_ator: ator, p_alvo: alvo, p_alvo_nome: alvoNome })
      if (error) falha('passar a pessoa a adulto', error)
    },
    async definirPermissao(casaId, ator, alvo, alvoNome, valor) {
      const { error } = await servicoDb.rpc('gerir_definir_gestor', { p_casa: casaId, p_ator: ator, p_alvo: alvo, p_alvo_nome: alvoNome, p_valor: valor })
      if (error) falha('mudar a permissão', error)
    },
  }
}
