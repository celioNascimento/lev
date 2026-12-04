import type { SupabaseClient } from '@supabase/supabase-js'
import type { ExcluidosOrcamento } from '@/lib/financas/orcamentos'
import type { OrcamentosRepo } from './orcamentos'
import type { Espaco } from '@/lib/espaco/espaco'
import { criarPersonalizacaoRepo } from './personalizacao-repo'

// Leituras usam o cliente do USUÁRIO (RLS). Gravações usam o de SERVIÇO, só depois de obterCasaId().

function falha(acao: string, erro: { message: string }): never {
  throw new Error(`Falha ao ${acao}: ${erro.message}`)
}

// Enquanto a migration dos tetos por subcategoria não foi aplicada, a tabela não existe: a tela segue sem eles em vez de quebrar.
const TABELA_AUSENTE = new Set(['42P01', 'PGRST205'])

// grupo -> subcategoria -> teto.
export async function listarOrcamentosSub(db: SupabaseClient): Promise<Record<string, Record<string, number>>> {
  const { data, error } = await db.from('orcamentos_subcategoria').select('grupo, sub, teto')
  if (error) {
    if (error.code && TABELA_AUSENTE.has(error.code)) return {}
    falha('ler os orçamentos por subcategoria', error)
  }
  const tetos: Record<string, Record<string, number>> = {}
  for (const o of data ?? []) (tetos[String(o.grupo)] ??= {})[String(o.sub)] = Number(o.teto)
  return tetos
}

// Linhas que a pessoa excluiu da tela de Orçamentos. Sem a tabela (migration não aplicada), é como se nenhuma tivesse sido excluída.
export async function listarOrcamentosExcluidos(db: SupabaseClient): Promise<ExcluidosOrcamento> {
  const { data, error } = await db.from('orcamentos_excluidos').select('grupo, sub')
  if (error) {
    if (error.code && TABELA_AUSENTE.has(error.code)) return { grupos: [], subs: {} }
    falha('ler as linhas excluídas dos orçamentos', error)
  }
  const saida: ExcluidosOrcamento = { grupos: [], subs: {} }
  for (const l of data ?? []) {
    const grupo = String(l.grupo)
    const sub = String(l.sub ?? '')
    if (sub === '') saida.grupos.push(grupo)
    else (saida.subs[grupo] ??= []).push(sub)
  }
  return saida
}

export function criarOrcamentosRepo(usuarioDb: SupabaseClient, servicoDb: SupabaseClient, espaco?: Espaco): OrcamentosRepo {
  const pers = criarPersonalizacaoRepo(usuarioDb, servicoDb, espaco)
  const agora = () => new Date().toISOString()
  return {
    obterCasaId: () => pers.obterCasaId(),
    async salvarTetosGrupo(casaId, itens) {
      const linhas = itens.map((i) => ({ casa_id: casaId, grupo: i.grupo, teto: i.teto, atualizado_em: agora() }))
      const { error } = await servicoDb.from('orcamentos_categoria').upsert(linhas, { onConflict: 'casa_id,grupo' })
      if (error) falha('gravar os tetos das categorias', error)
    },
    async salvarTetosSub(casaId, itens) {
      const linhas = itens.map((i) => ({ casa_id: casaId, grupo: i.grupo, sub: i.sub, teto: i.teto, atualizado_em: agora() }))
      const { error } = await servicoDb.from('orcamentos_subcategoria').upsert(linhas, { onConflict: 'casa_id,grupo,sub' })
      if (error) falha('gravar os tetos das subcategorias', error)
    },
    async removerTetoSub(casaId, grupo, sub) {
      const { error } = await servicoDb.from('orcamentos_subcategoria').delete().eq('casa_id', casaId).eq('grupo', grupo).eq('sub', sub)
      if (error) falha('remover o teto da subcategoria', error)
    },
    async excluirLinha(casaId, grupo, sub) {
      // Primeiro guarda que a linha saiu da lista; depois apaga os tetos. Se algo falhar no meio, repetir termina o serviço.
      const { error } = await servicoDb
        .from('orcamentos_excluidos')
        .upsert({ casa_id: casaId, grupo, sub: sub ?? '', excluido_em: agora() }, { onConflict: 'casa_id,grupo,sub' })
      if (error) falha('excluir a linha do orçamento', error)
      if (sub === null) {
        const cat = await servicoDb.from('orcamentos_categoria').delete().eq('casa_id', casaId).eq('grupo', grupo)
        if (cat.error) falha('apagar o teto da categoria excluída', cat.error)
        const subs = await servicoDb.from('orcamentos_subcategoria').delete().eq('casa_id', casaId).eq('grupo', grupo)
        if (subs.error) falha('apagar os tetos das subcategorias excluídas', subs.error)
        return
      }
      const um = await servicoDb.from('orcamentos_subcategoria').delete().eq('casa_id', casaId).eq('grupo', grupo).eq('sub', sub)
      if (um.error) falha('apagar o teto da subcategoria excluída', um.error)
    },
    async desfazerExclusao(casaId, grupo, sub) {
      const { error } = await servicoDb.from('orcamentos_excluidos').delete().eq('casa_id', casaId).eq('grupo', grupo).eq('sub', sub ?? '')
      if (error && !(error.code && TABELA_AUSENTE.has(error.code))) falha('trazer a linha de volta', error)
    },
    async categoriaExcluida(casaId, grupo) {
      const { data, error } = await servicoDb.from('orcamentos_excluidos').select('grupo').eq('casa_id', casaId).eq('grupo', grupo).eq('sub', '').limit(1)
      if (error) {
        if (error.code && TABELA_AUSENTE.has(error.code)) return false
        falha('conferir a categoria excluída', error)
      }
      return (data ?? []).length > 0
    },
    categoriasExistentes: () => pers.listarCategoriasProprias(),
    criarCategoria: (casaId, nome) => pers.criarCategoria(casaId, nome),
  }
}
