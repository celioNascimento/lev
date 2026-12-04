import type { SupabaseClient } from '@supabase/supabase-js'
import type { Espaco } from '@/lib/espaco/espaco'
import { ehCombustivel, ehTipoVeiculo, type Veiculo } from '@/lib/veiculos/tipos'
import { criarPersonalizacaoRepo } from './personalizacao-repo'
import type { DadosVeiculo, VeiculosRepo } from './veiculos'

// Leituras usam o cliente do USUÁRIO (RLS: só adulto com segundo fator). Gravações usam o cliente de SERVIÇO,
// e só chegam aqui depois de obterCasaId() confirmar, pelo login da pessoa, que ela é da casa.

function falha(acao: string, erro: { message: string }): never {
  throw new Error(`Falha ao ${acao}: ${erro.message}`)
}

const COLUNAS = 'id, tipo, apelido, marca, modelo, ano, placa, combustivel, valor_compra, data_compra, arquivado_em'

export async function listarVeiculos(db: SupabaseClient): Promise<Veiculo[]> {
  const { data, error } = await db.from('veiculos').select(COLUNAS).order('criada_em', { ascending: true })
  if (error) {
    // Se a migration ainda não foi aplicada, a tela abre normalmente, sem veículos.
    if (error.code === '42P01' || error.code === 'PGRST205') return []
    falha('ler os veículos', error)
  }
  return (data ?? []).flatMap((v) => (ehTipoVeiculo(v.tipo) ? [paraVeiculo(v)] : []))
}

export async function obterVeiculo(db: SupabaseClient, id: string): Promise<Veiculo | null> {
  const { data, error } = await db.from('veiculos').select(COLUNAS).eq('id', id).maybeSingle()
  if (error) {
    if (error.code === '42P01' || error.code === 'PGRST205') return null
    falha('ler o veículo', error)
  }
  return data && ehTipoVeiculo(data.tipo) ? paraVeiculo(data) : null
}

function paraVeiculo(v: Record<string, unknown>): Veiculo {
  return {
    id: String(v.id),
    tipo: v.tipo as Veiculo['tipo'],
    apelido: String(v.apelido),
    marca: v.marca ? String(v.marca) : null,
    modelo: v.modelo ? String(v.modelo) : null,
    ano: v.ano === null || v.ano === undefined ? null : Number(v.ano),
    placa: v.placa ? String(v.placa) : null,
    combustivel: ehCombustivel(v.combustivel) ? v.combustivel : null,
    valorCompra: v.valor_compra === null || v.valor_compra === undefined ? null : Number(v.valor_compra),
    dataCompra: v.data_compra ? String(v.data_compra) : null,
    arquivado: Boolean(v.arquivado_em),
  }
}

const emColunas = (d: DadosVeiculo) => ({
  tipo: d.tipo,
  apelido: d.apelido,
  marca: d.marca,
  modelo: d.modelo,
  ano: d.ano,
  placa: d.placa,
  combustivel: d.combustivel,
  valor_compra: d.valorCompra,
  data_compra: d.dataCompra,
})

export function criarVeiculosRepo(usuarioDb: SupabaseClient, servicoDb: SupabaseClient, espaco?: Espaco): VeiculosRepo {
  const pers = criarPersonalizacaoRepo(usuarioDb, servicoDb, espaco)
  return {
    obterCasaId: () => pers.obterCasaId(),

    async veiculoVisivel(id) {
      const { data, error } = await usuarioDb.from('veiculos').select('id').eq('id', id).maybeSingle()
      if (error) falha('ler o veículo', error)
      return Boolean(data)
    },
    async contarDaCasa(casaId) {
      const { count, error } = await usuarioDb.from('veiculos').select('id', { count: 'exact', head: true }).eq('casa_id', casaId)
      if (error) falha('contar os veículos', error)
      return count ?? 0
    },
    async criarVeiculo(casaId, dados) {
      const { data, error } = await servicoDb.from('veiculos').insert({ casa_id: casaId, ...emColunas(dados) }).select('id').single()
      if (error) falha('criar o veículo', error)
      return String(data.id)
    },
    async atualizarVeiculo(id, dados) {
      const { error } = await servicoDb.from('veiculos').update(emColunas(dados)).eq('id', id)
      if (error) falha('atualizar o veículo', error)
    },
    async definirArquivado(id, arquivado) {
      const { error } = await servicoDb.from('veiculos').update({ arquivado_em: arquivado ? new Date().toISOString() : null }).eq('id', id)
      if (error) falha(arquivado ? 'arquivar o veículo' : 'desarquivar o veículo', error)
    },
    async apagarVeiculo(id) {
      const { error } = await servicoDb.from('veiculos').delete().eq('id', id)
      if (error) falha('apagar o veículo', error)
    },
  }
}
