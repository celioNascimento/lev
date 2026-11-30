import type { SupabaseClient } from '@supabase/supabase-js'
import { ehStatus, ehTipo, type ItemProjeto, type PrevistoItem, type Projeto } from '@/lib/projetos/tipos'
import { criarPersonalizacaoRepo } from './personalizacao-repo'
import type { ProjetosRepo } from './projetos'

// Leituras usam o cliente do USUÁRIO (RLS). Gravações usam o cliente de SERVIÇO, e só chegam aqui
// depois de obterCasaId() confirmar, pelo login da pessoa, que ela é da casa.

function falha(acao: string, erro: { message: string }): never {
  throw new Error(`Falha ao ${acao}: ${erro.message}`)
}

export async function listarProjetos(db: SupabaseClient): Promise<Projeto[]> {
  const { data, error } = await db.from('projetos').select('id, nome, tipo, status, observacao').order('criada_em', { ascending: false })
  if (error) falha('ler os projetos', error)
  return (data ?? []).flatMap((p) =>
    ehTipo(p.tipo) && ehStatus(p.status)
      ? [{ id: String(p.id), nome: String(p.nome), tipo: p.tipo, status: p.status, observacao: p.observacao ? String(p.observacao) : null }]
      : [],
  )
}

export async function listarItensProjeto(db: SupabaseClient, projetoId?: string): Promise<ItemProjeto[]> {
  let q = db.from('projeto_itens').select('id, projeto_id, nome').order('criada_em', { ascending: true })
  if (projetoId) q = q.eq('projeto_id', projetoId)
  const { data, error } = await q
  if (error) falha('ler os itens dos projetos', error)
  return (data ?? []).map((i) => ({ id: String(i.id), projetoId: String(i.projeto_id), nome: String(i.nome) }))
}

// Previsto de todos os itens que a pessoa enxerga; `itemIds` limita aos itens de um projeto.
export async function listarPrevistos(db: SupabaseClient, itemIds?: string[]): Promise<PrevistoItem[]> {
  if (itemIds && itemIds.length === 0) return []
  let q = db.from('projeto_previsto').select('item_id, mes, valor')
  if (itemIds) q = q.in('item_id', itemIds)
  const { data, error } = await q
  if (error) falha('ler o previsto dos projetos', error)
  return (data ?? []).map((p) => ({ itemId: String(p.item_id), mes: String(p.mes), valor: Number(p.valor) }))
}

export function criarProjetosRepo(usuarioDb: SupabaseClient, servicoDb: SupabaseClient): ProjetosRepo {
  const pers = criarPersonalizacaoRepo(usuarioDb, servicoDb)
  return {
    obterCasaId: () => pers.obterCasaId(),

    async projetoVisivel(id) {
      const { data, error } = await usuarioDb.from('projetos').select('id').eq('id', id).maybeSingle()
      if (error) falha('ler o projeto', error)
      return Boolean(data)
    },
    async itemVisivel(id) {
      const { data, error } = await usuarioDb.from('projeto_itens').select('id').eq('id', id).maybeSingle()
      if (error) falha('ler o item', error)
      return Boolean(data)
    },
    async nomesDosItens(projetoId) {
      const { data, error } = await usuarioDb.from('projeto_itens').select('nome').eq('projeto_id', projetoId)
      if (error) falha('ler os itens', error)
      return (data ?? []).map((i) => String(i.nome))
    },
    async criarProjeto(casaId, e) {
      const { data, error } = await servicoDb.from('projetos').insert({ casa_id: casaId, nome: e.nome, tipo: e.tipo, observacao: e.observacao }).select('id').single()
      if (error) falha('criar o projeto', error)
      return String(data.id)
    },
    async atualizarProjeto(id, e) {
      const { error } = await servicoDb.from('projetos').update({ nome: e.nome, status: e.status, observacao: e.observacao }).eq('id', id)
      if (error) falha('atualizar o projeto', error)
    },
    async apagarProjeto(id) {
      const { error } = await servicoDb.from('projetos').delete().eq('id', id)
      if (error) falha('apagar o projeto', error)
    },
    async criarItem(casaId, projetoId, nome) {
      const { data, error } = await servicoDb.from('projeto_itens').insert({ casa_id: casaId, projeto_id: projetoId, nome }).select('id').single()
      if (error) falha('criar o item', error)
      return String(data.id)
    },
    async apagarItem(id) {
      const { error } = await servicoDb.from('projeto_itens').delete().eq('id', id)
      if (error) falha('apagar o item', error)
    },
    async salvarPrevisto(casaId, itemId, mes, valor) {
      // Restrição única COMPLETA (item + mês): aqui o upsert funciona.
      const { error } = await servicoDb.from('projeto_previsto').upsert({ casa_id: casaId, item_id: itemId, mes, valor }, { onConflict: 'item_id,mes' })
      if (error) falha('salvar o previsto', error)
    },
    async removerPrevisto(itemId, mes) {
      const { error } = await servicoDb.from('projeto_previsto').delete().eq('item_id', itemId).eq('mes', mes)
      if (error) falha('remover o previsto', error)
    },
  }
}
