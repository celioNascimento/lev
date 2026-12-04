import type { SupabaseClient } from '@supabase/supabase-js'
import type { ItemCompra } from '@/lib/quadro/compras'
import type { ComprasRepo, ContextoQuadro } from './quadro-compras'
import { TABELA_AUSENTE } from './contas-a-pagar-repo'

// O Quadro da Família é só da casa de família, para qualquer papel (adulto, filho, tablet). Por isso não usa o seletor Tudo/Meu/Família.
// Leituras usam o cliente do USUÁRIO (RLS, função sou_da_casa). Gravações usam o de SERVIÇO, só depois de contexto() confirmar,
// pelo login da pessoa, que ela é da família e qual é o papel dela.

function falha(acao: string, erro: { message: string }): never {
  throw new Error(`Falha ao ${acao}: ${erro.message}`)
}

// A família da pessoa e o papel dela. Vem de uma função do banco que só responde a membro com segundo fator.
// Sem a função (migration não aplicada) ou sem família, devolve nulo e a tela abre vazia.
export async function contextoDoQuadro(db: SupabaseClient): Promise<ContextoQuadro | null> {
  const { data, error } = await db.rpc('casas_do_quadro')
  if (error) {
    if (error.code && (TABELA_AUSENTE.has(error.code) || error.code === '42883' || error.code === 'PGRST202')) return null
    falha('conferir a família', error)
  }
  const linha = (data as { casa_id: unknown; papel: unknown }[] | null)?.[0]
  if (!linha) return null
  const papel = linha.papel === 'filho' || linha.papel === 'quadro' ? linha.papel : 'adulto'
  return { casaId: String(linha.casa_id), papel }
}

export async function listarCompras(db: SupabaseClient, casaId: string): Promise<ItemCompra[]> {
  const { data, error } = await db
    .from('quadro_compras')
    .select('id, nome, loja, quantidade, comprado, comprado_por, criada_em')
    .eq('casa_id', casaId)
    .order('criada_em', { ascending: true })
    .limit(1000)
  if (error) {
    if (error.code && TABELA_AUSENTE.has(error.code)) return []
    falha('ler a lista de compras', error)
  }
  return (data ?? []).map((l) => ({
    id: String(l.id),
    nome: String(l.nome),
    loja: l.loja === null ? null : String(l.loja),
    quantidade: l.quantidade === null ? null : String(l.quantidade),
    comprado: Boolean(l.comprado),
    compradoPor: l.comprado_por === null ? null : String(l.comprado_por),
    criadaEm: String(l.criada_em),
  }))
}

export function criarComprasRepo(usuarioDb: SupabaseClient, servicoDb: SupabaseClient): ComprasRepo {
  return {
    contexto: () => contextoDoQuadro(usuarioDb),
    async contarAbertos(casaId) {
      const { count, error } = await usuarioDb.from('quadro_compras').select('id', { count: 'exact', head: true }).eq('casa_id', casaId).eq('comprado', false)
      if (error) falha('contar os itens da lista', error)
      return count ?? 0
    },
    async inserir(casaId, usuarioId, item) {
      const { error } = await servicoDb.from('quadro_compras').insert({ casa_id: casaId, criado_por: usuarioId, nome: item.nome, loja: item.loja, quantidade: item.quantidade })
      if (error) falha('adicionar à lista', error)
    },
    async marcar(casaId, id, comprado, usuarioId) {
      const { error } = await servicoDb
        .from('quadro_compras')
        .update({ comprado, comprado_por: comprado ? usuarioId : null, comprado_em: comprado ? new Date().toISOString() : null })
        .eq('casa_id', casaId)
        .eq('id', id)
      if (error) falha('marcar o item', error)
    },
    async apagar(casaId, id) {
      const { error } = await servicoDb.from('quadro_compras').delete().eq('casa_id', casaId).eq('id', id)
      if (error) falha('apagar o item', error)
    },
    async limparComprados(casaId) {
      const { error } = await servicoDb.from('quadro_compras').delete().eq('casa_id', casaId).eq('comprado', true)
      if (error) falha('limpar os itens comprados', error)
    },
  }
}
