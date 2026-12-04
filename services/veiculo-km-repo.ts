import type { SupabaseClient } from '@supabase/supabase-js'
import type { Espaco } from '@/lib/espaco/espaco'
import { registrosDeKm, type Abastecimento, type KmDeServico, type Leitura, type RegistroKm } from '@/lib/veiculos/km'
import { ehCombustivel } from '@/lib/veiculos/tipos'
import { criarPersonalizacaoRepo } from './personalizacao-repo'
import type { DadosAbastecimento, DadosLeitura, VeiculoKmRepo } from './veiculo-km'

// Leituras usam o cliente do USUÁRIO (RLS: só adulto com segundo fator). Gravações usam o cliente de SERVIÇO,
// e só chegam aqui depois de obterCasaId() confirmar, pelo login da pessoa, que ela é da casa.

function falha(acao: string, erro: { message: string }): never {
  throw new Error(`Falha ao ${acao}: ${erro.message}`)
}

const tabelaAusente = (e: { code?: string }) => e.code === '42P01' || e.code === 'PGRST205'
const COLUNA_AUSENTE = '42703'

export type KmDoVeiculo = { leituras: Leitura[]; abastecimentos: Abastecimento[] }

// Tudo o que o veículo tem de km e abastecimento, do mais novo para o mais antigo.
// Se a migration ainda não foi aplicada, a tela abre normalmente, sem registros.
export async function listarKmDoVeiculo(db: SupabaseClient, veiculoId: string): Promise<KmDoVeiculo> {
  const consultaAbastecimentos = (colunas: string) => db.from('veiculo_abastecimentos').select(colunas).eq('veiculo_id', veiculoId).order('data', { ascending: false }).order('km', { ascending: false })
  const [l, a0] = await Promise.all([
    db.from('veiculo_leituras').select('id, data, km').eq('veiculo_id', veiculoId).order('data', { ascending: false }).order('km', { ascending: false }),
    consultaAbastecimentos('id, data, quantidade, km, tanque_cheio, gasto_id'),
  ])
  // Coluna gasto_id ainda não existe (migration do dinheiro não aplicada): os abastecimentos vêm sem valor.
  const a = a0.error?.code === COLUNA_AUSENTE ? await consultaAbastecimentos('id, data, quantidade, km, tanque_cheio') : a0
  if (l.error && !tabelaAusente(l.error)) falha('ler as leituras de km', l.error)
  if (a.error && !tabelaAusente(a.error)) falha('ler os abastecimentos', a.error)
  return {
    leituras: (l.data ?? []).map((r) => ({ id: String(r.id), data: String(r.data), km: Number(r.km) })),
    abastecimentos: ((a.data ?? []) as unknown as Record<string, unknown>[]).map((r) => ({ id: String(r.id), data: String(r.data), quantidade: Number(r.quantidade), km: Number(r.km), tanqueCheio: Boolean(r.tanque_cheio), gastoId: r.gasto_id ? String(r.gasto_id) : null })),
  }
}

// O km de cada serviço de manutenção (um por serviço, mesmo com vários itens). Sem a tabela (migration não aplicada), vem vazio.
export async function listarKmDosServicos(db: SupabaseClient, veiculoId: string): Promise<KmDeServico[]> {
  const { data, error } = await db.from('veiculo_manutencoes').select('servico_id, data, km').eq('veiculo_id', veiculoId).limit(2000)
  if (error) {
    if (tabelaAusente(error)) return []
    falha('ler os serviços', error)
  }
  const mapa = new Map<string, KmDeServico>()
  for (const r of data ?? []) mapa.set(String(r.servico_id), { servicoId: String(r.servico_id), data: String(r.data), km: Number(r.km) })
  return [...mapa.values()]
}

export function criarVeiculoKmRepo(usuarioDb: SupabaseClient, servicoDb: SupabaseClient, espaco?: Espaco): VeiculoKmRepo {
  const pers = criarPersonalizacaoRepo(usuarioDb, servicoDb, espaco)
  return {
    obterCasaId: () => pers.obterCasaId(),

    async veiculoDaPessoa(id) {
      const { data, error } = await usuarioDb.from('veiculos').select('casa_id, combustivel').eq('id', id).maybeSingle()
      if (error) falha('ler o veículo', error)
      return data ? { casaId: String(data.casa_id), combustivel: ehCombustivel(data.combustivel) ? data.combustivel : null } : null
    },
    async registrosKm(veiculoId): Promise<RegistroKm[]> {
      const [{ leituras, abastecimentos }, servicos] = await Promise.all([listarKmDoVeiculo(usuarioDb, veiculoId), listarKmDosServicos(usuarioDb, veiculoId)])
      return registrosDeKm(leituras, abastecimentos, servicos)
    },
    async criarLeitura(casaId, veiculoId, d: DadosLeitura) {
      const { error } = await servicoDb.from('veiculo_leituras').insert({ casa_id: casaId, veiculo_id: veiculoId, data: d.data, km: d.km })
      if (error) falha('salvar o km', error)
    },
    async apagarLeitura(id) {
      const { error } = await servicoDb.from('veiculo_leituras').delete().eq('id', id)
      if (error) falha('apagar a leitura de km', error)
    },
    async criarAbastecimento(casaId, veiculoId, d: DadosAbastecimento) {
      const { error } = await servicoDb.from('veiculo_abastecimentos').insert({ casa_id: casaId, veiculo_id: veiculoId, data: d.data, quantidade: d.quantidade, km: d.km, tanque_cheio: d.tanqueCheio, gasto_id: d.gastoId ?? null })
      if (error) falha('salvar o abastecimento', error)
    },
    async atualizarAbastecimento(id, d: DadosAbastecimento) {
      const { error } = await servicoDb.from('veiculo_abastecimentos').update({ data: d.data, quantidade: d.quantidade, km: d.km, tanque_cheio: d.tanqueCheio }).eq('id', id)
      if (error) falha('atualizar o abastecimento', error)
    },
    async apagarAbastecimento(id) {
      const { error } = await servicoDb.from('veiculo_abastecimentos').delete().eq('id', id)
      if (error) falha('apagar o abastecimento', error)
    },
  }
}
