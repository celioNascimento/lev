import type { SupabaseClient } from '@supabase/supabase-js'
import type { LinkItem, LinkValido } from '@/lib/projetos/links'
import { ehStatus, ehTipo, type ItemProjeto, type NotaMes, type PrevistoItem, type Projeto } from '@/lib/projetos/tipos'
import type { Espaco } from '@/lib/espaco/espaco'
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

// Links de referência dos itens (do mais antigo ao mais novo). `itemIds` limita aos itens de um projeto.
export async function listarLinksItens(db: SupabaseClient, itemIds?: string[]): Promise<LinkItem[]> {
  if (itemIds && itemIds.length === 0) return []
  const ler = (colunas: string) => {
    const q = db.from('projeto_item_links').select(colunas).order('criada_em', { ascending: true })
    return itemIds ? q.in('item_id', itemIds) : q
  }
  let { data, error } = await ler('id, item_id, titulo, url, preco, escolhido')
  // Se a migration das opções escolhidas ainda não foi aplicada (coluna inexistente), lê sem ela: nada vem escolhido.
  if (error && (error.code === '42703' || error.code === 'PGRST204')) ({ data, error } = await ler('id, item_id, titulo, url, preco'))
  if (error) {
    // Se a migration dos links ainda não foi aplicada, a tela segue funcionando, sem links.
    if (error.code === '42P01' || error.code === 'PGRST205') return []
    falha('ler os links dos itens', error)
  }
  return ((data ?? []) as unknown as Record<string, unknown>[]).map((l) => ({
    id: String(l.id),
    itemId: String(l.item_id),
    titulo: String(l.titulo),
    url: String(l.url),
    preco: l.preco === null ? null : Number(l.preco),
    escolhido: l.escolhido === true,
  }))
}

// Notas por mês do plano de um projeto.
export async function listarNotasMes(db: SupabaseClient, projetoId: string): Promise<NotaMes[]> {
  const { data, error } = await db.from('projeto_notas_mes').select('projeto_id, mes, nota').eq('projeto_id', projetoId)
  if (error) {
    // Se a migration do plano mensal ainda não foi aplicada, a tela segue funcionando, sem notas.
    if (error.code === '42P01' || error.code === 'PGRST205') return []
    falha('ler as notas dos meses', error)
  }
  return (data ?? []).map((n) => ({ projetoId: String(n.projeto_id), mes: String(n.mes), nota: String(n.nota) }))
}

export function criarProjetosRepo(usuarioDb: SupabaseClient, servicoDb: SupabaseClient, espaco?: Espaco): ProjetosRepo {
  const pers = criarPersonalizacaoRepo(usuarioDb, servicoDb, espaco)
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
    async linkVisivel(id) {
      const { data, error } = await usuarioDb.from('projeto_item_links').select('id').eq('id', id).maybeSingle()
      if (error) falha('ler o link', error)
      return Boolean(data)
    },
    async contarLinksDoItem(itemId) {
      const { count, error } = await usuarioDb.from('projeto_item_links').select('id', { count: 'exact', head: true }).eq('item_id', itemId)
      if (error) falha('contar os links do item', error)
      return count ?? 0
    },
    async criarLinks(casaId, itemId, links: LinkValido[]) {
      const { error } = await servicoDb.from('projeto_item_links').insert(links.map((l) => ({ casa_id: casaId, item_id: itemId, titulo: l.titulo, url: l.url, preco: l.preco })))
      if (error) falha('guardar os links', error)
    },
    async obterLink(id) {
      const { data, error } = await usuarioDb.from('projeto_item_links').select('preco').eq('id', id).maybeSingle()
      if (error) falha('ler o link', error)
      return data ? { preco: data.preco === null ? null : Number(data.preco) } : null
    },
    async marcarLinkEscolhido(id, escolhido) {
      const { error } = await servicoDb.from('projeto_item_links').update({ escolhido }).eq('id', id)
      if (error) falha('marcar a opção escolhida', error)
    },
    async apagarLink(id) {
      const { error } = await servicoDb.from('projeto_item_links').delete().eq('id', id)
      if (error) falha('apagar o link', error)
    },
    async salvarNotaMes(casaId, projetoId, mes, nota) {
      // Restrição única COMPLETA (projeto + mês): aqui o upsert funciona.
      const { error } = await servicoDb.from('projeto_notas_mes').upsert({ casa_id: casaId, projeto_id: projetoId, mes, nota, atualizada_em: new Date().toISOString() }, { onConflict: 'projeto_id,mes' })
      if (error) falha('salvar a nota do mês', error)
    },
    async removerNotaMes(projetoId, mes) {
      const { error } = await servicoDb.from('projeto_notas_mes').delete().eq('projeto_id', projetoId).eq('mes', mes)
      if (error) falha('remover a nota do mês', error)
    },
    async removerPrevisto(itemId, mes) {
      const { error } = await servicoDb.from('projeto_previsto').delete().eq('item_id', itemId).eq('mes', mes)
      if (error) falha('remover o previsto', error)
    },
  }
}

// Projetos que ainda recebem compras (planejando ou em andamento), com seus itens: as opções do "Marcar como de um projeto".
export type OpcaoProjeto = { id: string; nome: string; itens: { id: string; nome: string }[] }

export async function listarOpcoesProjeto(db: SupabaseClient): Promise<OpcaoProjeto[]> {
  const [projetos, itens] = await Promise.all([listarProjetos(db), listarItensProjeto(db)])
  return projetos
    .filter((p) => p.status === 'planejando' || p.status === 'andando')
    .map((p) => ({ id: p.id, nome: p.nome, itens: itens.filter((i) => i.projetoId === p.id).map((i) => ({ id: i.id, nome: i.nome })) }))
}
