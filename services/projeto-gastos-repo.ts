import type { SupabaseClient } from '@supabase/supabase-js'
import type { MarcaProjeto } from '@/lib/projetos/gastos'
import type { Espaco } from '@/lib/espaco/espaco'
import { criarPersonalizacaoRepo } from './personalizacao-repo'
import type { ProjetoGastosRepo } from './projeto-gastos'

// Leituras de conferência usam o cliente do USUÁRIO (RLS). Gravações usam o de SERVIÇO, só depois de obterCasaId().
// projeto_gastos tem índices únicos PARCIAIS: nada de upsert (o serviço confere antes de criar).

function falha(acao: string, erro: { message: string }): never {
  throw new Error(`Falha ao ${acao}: ${erro.message}`)
}

const tabelaAusente = (e: { code?: string }) => e.code === '42P01' || e.code === 'PGRST205'

// Marcas de gasto de projeto, para pintar as compras: { porTransacao, porChave }. Se a tabela ainda não existe (migration não aplicada), nada vem marcado.
export type MarcasDeProjeto = { porTransacao: Record<string, MarcaProjeto>; porChave: Record<string, MarcaProjeto> }

export async function listarMarcasProjeto(db: SupabaseClient): Promise<MarcasDeProjeto> {
  const { data, error } = await db.from('projeto_gastos').select('projeto_id, item_id, transacao_id, chave_parcela').limit(5000)
  if (error) {
    if (tabelaAusente(error)) return { porTransacao: {}, porChave: {} }
    falha('ler os gastos dos projetos', error)
  }
  const porTransacao: Record<string, MarcaProjeto> = {}
  const porChave: Record<string, MarcaProjeto> = {}
  for (const l of data ?? []) {
    const marca = { projetoId: String(l.projeto_id), itemId: l.item_id ? String(l.item_id) : null }
    if (l.transacao_id) porTransacao[String(l.transacao_id)] = marca
    else if (l.chave_parcela) porChave[String(l.chave_parcela)] = marca
  }
  return { porTransacao, porChave }
}

export function criarProjetoGastosRepo(usuarioDb: SupabaseClient, servicoDb: SupabaseClient, espaco?: Espaco): ProjetoGastosRepo {
  const pers = criarPersonalizacaoRepo(usuarioDb, servicoDb, espaco)
  const ler = async (consulta: PromiseLike<{ data: { id: unknown; projeto_id: unknown; item_id: unknown } | null; error: { message: string } | null }>) => {
    const { data, error } = await consulta
    if (error) falha('ler a marca do projeto', error)
    return data ? { id: String(data.id), projetoId: String(data.projeto_id), itemId: data.item_id ? String(data.item_id) : null } : null
  }
  return {
    obterCasaId: () => pers.obterCasaId(),

    async transacao(id) {
      const { data, error } = await usuarioDb.from('transacoes_bancarias').select('descricao, valor, conta_id, parcela_atual, parcela_total, contas_bancarias(tipo)').eq('id', id).maybeSingle()
      if (error) falha('ler a compra', error)
      if (!data) return null
      const conta = Array.isArray(data.contas_bancarias) ? data.contas_bancarias[0] : data.contas_bancarias
      if (!conta) return null
      return {
        descricao: String(data.descricao),
        valor: Number(data.valor),
        contaId: String(data.conta_id),
        contaTipo: conta.tipo === 'CREDIT' ? 'CREDIT' : 'BANK',
        parcela: data.parcela_atual && data.parcela_total ? { atual: Number(data.parcela_atual), total: Number(data.parcela_total) } : null,
      }
    },
    async projetoExiste(projetoId) {
      const { data, error } = await usuarioDb.from('projetos').select('id').eq('id', projetoId).maybeSingle()
      if (error) falha('ler o projeto', error)
      return Boolean(data)
    },
    async itemDoProjeto(itemId, projetoId) {
      const { data, error } = await usuarioDb.from('projeto_itens').select('id').eq('id', itemId).eq('projeto_id', projetoId).maybeSingle()
      if (error) falha('ler o item', error)
      return Boolean(data)
    },
    async ehDeVeiculo(transacaoId, chave) {
      const porTransacao = await usuarioDb.from('veiculo_gastos').select('id').eq('transacao_id', transacaoId).maybeSingle()
      if (porTransacao.error && !tabelaAusente(porTransacao.error)) falha('ler a marca do veículo', porTransacao.error)
      if (porTransacao.data) return true
      if (!chave) return false
      const porChave = await usuarioDb.from('veiculo_gastos').select('id').eq('chave_parcela', chave).maybeSingle()
      if (porChave.error && !tabelaAusente(porChave.error)) falha('ler a marca do veículo', porChave.error)
      return Boolean(porChave.data)
    },
    marcaDaTransacao: (transacaoId) => ler(usuarioDb.from('projeto_gastos').select('id, projeto_id, item_id').eq('transacao_id', transacaoId).maybeSingle()),
    marcaDaChave: (chave) => ler(usuarioDb.from('projeto_gastos').select('id, projeto_id, item_id').eq('chave_parcela', chave).maybeSingle()),
    async criarMarca(m) {
      const { error } = await servicoDb.from('projeto_gastos').insert({ casa_id: m.casaId, projeto_id: m.projetoId, item_id: m.itemId, transacao_id: m.transacaoId ?? null, chave_parcela: m.chave ?? null })
      if (error) falha('marcar a compra', error)
    },
    async atualizarMarca(id, projetoId, itemId) {
      const { error } = await servicoDb.from('projeto_gastos').update({ projeto_id: projetoId, item_id: itemId }).eq('id', id)
      if (error) falha('atualizar a marca', error)
    },
    async apagarMarca(id) {
      const { error } = await servicoDb.from('projeto_gastos').delete().eq('id', id)
      if (error) falha('desfazer a marca', error)
    },
  }
}
