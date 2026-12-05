import type { SupabaseClient } from '@supabase/supabase-js'
import type { Espaco } from '@/lib/espaco/espaco'
import { ehTipoGasto, type MarcaVeiculo, type TipoGasto } from '@/lib/veiculos/gastos'
import { criarContasAPagarRepo } from './contas-a-pagar-repo'
import { criarPersonalizacaoRepo } from './personalizacao-repo'
import type { VeiculoGastosRepo } from './veiculo-gastos'

// Leituras usam o cliente do USUÁRIO (RLS, já filtrado pelo espaço). Gravações usam o de SERVIÇO, só depois de obterCasaId().
// veiculo_gastos tem índices únicos PARCIAIS: nada de upsert (o serviço confere antes de criar).

function falha(acao: string, erro: { message: string }): never {
  throw new Error(`Falha ao ${acao}: ${erro.message}`)
}

const tabelaAusente = (e: { code?: string }) => e.code === '42P01' || e.code === 'PGRST205'

const tipoDe = (v: unknown): TipoGasto => (ehTipoGasto(v) ? v : 'outros')

// Marcas de gasto de veículo, para pintar as compras: { porTransacao, porChave }. Se a tabela ainda não existe (migration não aplicada), nada vem marcado.
export type MarcasDeVeiculo = { porTransacao: Record<string, MarcaVeiculo>; porChave: Record<string, MarcaVeiculo> }

export async function listarMarcasVeiculo(db: SupabaseClient): Promise<MarcasDeVeiculo> {
  const { data, error } = await db.from('veiculo_gastos').select('id, veiculo_id, tipo, fora_da_media, transacao_id, chave_parcela').limit(5000)
  if (error) {
    if (tabelaAusente(error)) return { porTransacao: {}, porChave: {} }
    falha('ler os gastos dos veículos', error)
  }
  const porTransacao: Record<string, MarcaVeiculo> = {}
  const porChave: Record<string, MarcaVeiculo> = {}
  for (const l of data ?? []) {
    const marca: MarcaVeiculo = { veiculoId: String(l.veiculo_id), tipo: tipoDe(l.tipo), foraDaMedia: Boolean(l.fora_da_media), gastoId: String(l.id) }
    if (l.transacao_id) porTransacao[String(l.transacao_id)] = marca
    else if (l.chave_parcela) porChave[String(l.chave_parcela)] = marca
  }
  return { porTransacao, porChave }
}

// Veículos (não arquivados) que a pessoa enxerga no espaço, para escolher ao marcar uma compra.
// A tabela guarda `arquivado_em` (data); não existe coluna `arquivado`.
export async function listarOpcoesVeiculo(db: SupabaseClient): Promise<{ id: string; apelido: string }[]> {
  const { data, error } = await db.from('veiculos').select('id, apelido').is('arquivado_em', null).order('apelido')
  if (error) {
    if (tabelaAusente(error)) return []
    falha('ler os veículos', error)
  }
  return (data ?? []).map((v) => ({ id: String(v.id), apelido: String(v.apelido) }))
}

export function criarVeiculoGastosRepo(usuarioDb: SupabaseClient, servicoDb: SupabaseClient, espaco?: Espaco): VeiculoGastosRepo {
  const pers = criarPersonalizacaoRepo(usuarioDb, servicoDb, espaco)
  const contas = criarContasAPagarRepo(usuarioDb, servicoDb, espaco)
  const ler = async (consulta: PromiseLike<{ data: { id: unknown; veiculo_id: unknown; tipo: unknown; fora_da_media: unknown } | null; error: { message: string } | null }>) => {
    const { data, error } = await consulta
    if (error) falha('ler a marca do veículo', error)
    return data ? { id: String(data.id), veiculoId: String(data.veiculo_id), tipo: tipoDe(data.tipo), foraDaMedia: Boolean(data.fora_da_media) } : null
  }
  const colunas = 'id, veiculo_id, tipo, fora_da_media'
  return {
    obterCasaId: () => pers.obterCasaId(),

    async veiculo(id) {
      const { data, error } = await usuarioDb.from('veiculos').select('apelido, arquivado_em').eq('id', id).maybeSingle()
      if (error) falha('ler o veículo', error)
      return data ? { apelido: String(data.apelido), arquivado: data.arquivado_em != null } : null
    },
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
    async ehDeProjeto(transacaoId, chave) {
      const porTransacao = await usuarioDb.from('projeto_gastos').select('id').eq('transacao_id', transacaoId).maybeSingle()
      if (porTransacao.error && !tabelaAusente(porTransacao.error)) falha('ler a marca do projeto', porTransacao.error)
      if (porTransacao.data) return true
      if (!chave) return false
      const porChave = await usuarioDb.from('projeto_gastos').select('id').eq('chave_parcela', chave).maybeSingle()
      if (porChave.error && !tabelaAusente(porChave.error)) falha('ler a marca do projeto', porChave.error)
      return Boolean(porChave.data)
    },
    marcaDaTransacao: (transacaoId) => ler(usuarioDb.from('veiculo_gastos').select(colunas).eq('transacao_id', transacaoId).maybeSingle()),
    marcaDaChave: (chave) => ler(usuarioDb.from('veiculo_gastos').select(colunas).eq('chave_parcela', chave).maybeSingle()),
    async gasto(id) {
      const { data, error } = await usuarioDb.from('veiculo_gastos').select('id, veiculo_id, tipo, transacao_id').eq('id', id).maybeSingle()
      if (error) falha('ler o gasto', error)
      return data ? { id: String(data.id), veiculoId: String(data.veiculo_id), tipo: tipoDe(data.tipo), transacaoId: data.transacao_id ? String(data.transacao_id) : null } : null
    },
    async abastecimentoLigado(gastoId) {
      const { data, error } = await usuarioDb.from('veiculo_abastecimentos').select('id').eq('gasto_id', gastoId).limit(1)
      if (error) falha('ler os abastecimentos', error)
      return (data ?? []).length > 0
    },
    async criarMarca(m) {
      const { data, error } = await servicoDb
        .from('veiculo_gastos')
        .insert({ casa_id: m.casaId, veiculo_id: m.veiculoId, tipo: m.tipo, fora_da_media: m.foraDaMedia, transacao_id: m.transacaoId ?? null, chave_parcela: m.chave ?? null })
        .select('id')
        .single()
      if (error) falha('marcar a compra', error)
      return String(data.id)
    },
    async atualizarMarca(id, m) {
      const { error } = await servicoDb.from('veiculo_gastos').update({ veiculo_id: m.veiculoId, tipo: m.tipo, fora_da_media: m.foraDaMedia }).eq('id', id)
      if (error) falha('atualizar a marca', error)
    },
    async apagarMarca(id) {
      const { error } = await servicoDb.from('veiculo_gastos').delete().eq('id', id)
      if (error) falha('desfazer a marca', error)
    },
    contaDinheiro: (casaId, preferidaId) => contas.contaDinheiro(casaId, preferidaId),
  }
}
