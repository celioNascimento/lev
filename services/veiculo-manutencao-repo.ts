import type { SupabaseClient } from '@supabase/supabase-js'
import type { Espaco } from '@/lib/espaco/espaco'
import type { ItemFeito, Plano } from '@/lib/veiculos/manutencao'
import { ehTipoVeiculo } from '@/lib/veiculos/tipos'
import { criarPersonalizacaoRepo } from './personalizacao-repo'
import type { ManutencaoRepo } from './veiculo-manutencao'

// Leituras usam o cliente do USUÁRIO (RLS: só adulto com segundo fator). Gravações usam o de SERVIÇO, só depois de obterCasaId().

function falha(acao: string, erro: { message: string }): never {
  throw new Error(`Falha ao ${acao}: ${erro.message}`)
}

const tabelaAusente = (e: { code?: string }) => e.code === '42P01' || e.code === 'PGRST205'

export type ManutencaoDoVeiculo = { planos: Plano[]; itens: ItemFeito[] }

const planoDe = (r: Record<string, unknown>): Plano => ({ id: String(r.id), nome: String(r.nome), aCadaKm: r.a_cada_km === null ? null : Number(r.a_cada_km), aCadaMeses: r.a_cada_meses === null ? null : Number(r.a_cada_meses) })
const itemDe = (r: Record<string, unknown>): ItemFeito => ({ id: String(r.id), servicoId: String(r.servico_id), planoId: r.plano_id ? String(r.plano_id) : null, descricao: String(r.descricao), data: String(r.data), km: Number(r.km), gastoId: r.gasto_id ? String(r.gasto_id) : null })

export async function listarPlanos(db: SupabaseClient, veiculoId: string): Promise<Plano[]> {
  const { data, error } = await db.from('veiculo_planos').select('id, nome, a_cada_km, a_cada_meses').eq('veiculo_id', veiculoId).order('nome')
  if (error) {
    if (tabelaAusente(error)) return []
    falha('ler os itens de manutenção', error)
  }
  return (data ?? []).map(planoDe)
}

export async function listarItensFeitos(db: SupabaseClient, veiculoId: string): Promise<ItemFeito[]> {
  const { data, error } = await db.from('veiculo_manutencoes').select('id, servico_id, plano_id, descricao, data, km, gasto_id').eq('veiculo_id', veiculoId).order('data', { ascending: false }).order('km', { ascending: false }).limit(2000)
  if (error) {
    if (tabelaAusente(error)) return []
    falha('ler os serviços', error)
  }
  return (data ?? []).map(itemDe)
}

// Planos e serviços do veículo (a tela abre normalmente, sem eles, se a migration ainda não foi aplicada).
export async function listarManutencaoDoVeiculo(db: SupabaseClient, veiculoId: string): Promise<ManutencaoDoVeiculo> {
  const [planos, itens] = await Promise.all([listarPlanos(db, veiculoId), listarItensFeitos(db, veiculoId)])
  return { planos, itens }
}

export function criarManutencaoRepo(usuarioDb: SupabaseClient, servicoDb: SupabaseClient, espaco?: Espaco): ManutencaoRepo {
  const pers = criarPersonalizacaoRepo(usuarioDb, servicoDb, espaco)
  return {
    obterCasaId: () => pers.obterCasaId(),

    async veiculo(id) {
      const { data, error } = await usuarioDb.from('veiculos').select('casa_id, tipo, apelido, arquivado_em').eq('id', id).maybeSingle()
      if (error) falha('ler o veículo', error)
      return data && ehTipoVeiculo(data.tipo) ? { casaId: String(data.casa_id), tipo: data.tipo, apelido: String(data.apelido), arquivado: data.arquivado_em !== null } : null
    },
    planos: (veiculoId) => listarPlanos(usuarioDb, veiculoId),
    servicos: (veiculoId) => listarItensFeitos(usuarioDb, veiculoId),
    async criarPlanos(casaId, veiculoId, itens) {
      const { error } = await servicoDb.from('veiculo_planos').insert(itens.map((i) => ({ casa_id: casaId, veiculo_id: veiculoId, nome: i.nome, a_cada_km: i.aCadaKm, a_cada_meses: i.aCadaMeses })))
      if (error) falha('salvar os itens', error)
    },
    async atualizarPlano(id, d) {
      const { error } = await servicoDb.from('veiculo_planos').update({ nome: d.nome, a_cada_km: d.aCadaKm, a_cada_meses: d.aCadaMeses }).eq('id', id)
      if (error) falha('atualizar o item', error)
    },
    async apagarPlano(id) {
      const { error } = await servicoDb.from('veiculo_planos').delete().eq('id', id)
      if (error) falha('apagar o item', error)
    },
    async criarServico(casaId, veiculoId, s) {
      const { error } = await servicoDb.from('veiculo_manutencoes').insert(s.itens.map((i) => ({ casa_id: casaId, veiculo_id: veiculoId, servico_id: s.servicoId, plano_id: i.planoId, descricao: i.descricao, data: s.data, km: s.km, gasto_id: s.gastoId })))
      if (error) falha('salvar o serviço', error)
    },
    async apagarServico(veiculoId, servicoId) {
      const { error } = await servicoDb.from('veiculo_manutencoes').delete().eq('veiculo_id', veiculoId).eq('servico_id', servicoId)
      if (error) falha('apagar o serviço', error)
    },
  }
}
