import type { SupabaseClient } from '@supabase/supabase-js'
import type { Espaco } from '@/lib/espaco/espaco'
import { ehTipoVencimento, type PagamentoDeConta, type Vencimento, type VencimentoAntigo } from '@/lib/veiculos/vencimentos'
import { listarCasas } from './casas-repo'
import { criarPersonalizacaoRepo } from './personalizacao-repo'
import type { VencimentosRepo } from './veiculo-vencimentos'

// Leituras usam o cliente do USUÁRIO (RLS: só adulto com segundo fator). Gravações usam o de SERVIÇO, só depois de obterCasaId().

function falha(acao: string, erro: { message: string }): never {
  throw new Error(`Falha ao ${acao}: ${erro.message}`)
}

const tabelaAusente = (e: { code?: string }) => e.code === '42P01' || e.code === 'PGRST205'

export type VencimentosLidos = { vencimentos: Vencimento[]; historico: VencimentoAntigo[]; pagamentos: PagamentoDeConta[] }
const VAZIO: VencimentosLidos = { vencimentos: [], historico: [], pagamentos: [] }

const COLUNAS = 'id, tipo, nome, vence_em, conta_a_pagar_id'
const vencimentoDe = (r: Record<string, unknown>): Vencimento | null =>
  ehTipoVencimento(r.tipo) ? { id: String(r.id), tipo: r.tipo, nome: r.nome ? String(r.nome) : null, venceEm: String(r.vence_em), contaId: r.conta_a_pagar_id ? String(r.conta_a_pagar_id) : null } : null

// Dado o filtro dos vencimentos, lê também o histórico e os pagamentos das contas ligadas (as atuais e as das renovações).
async function completar(db: SupabaseClient, vencimentos: Vencimento[]): Promise<VencimentosLidos> {
  if (vencimentos.length === 0) return VAZIO
  const hist = await db.from('veiculo_vencimento_historico').select('vencimento_id, venceu_em, conta_a_pagar_id').in('vencimento_id', vencimentos.map((v) => v.id)).order('venceu_em', { ascending: false }).limit(500)
  if (hist.error && !tabelaAusente(hist.error)) falha('ler o histórico dos vencimentos', hist.error)
  const historico: VencimentoAntigo[] = (hist.data ?? []).map((h) => ({ vencimentoId: String(h.vencimento_id), venceuEm: String(h.venceu_em), contaId: h.conta_a_pagar_id ? String(h.conta_a_pagar_id) : null }))
  const contaIds = [...new Set([...vencimentos.map((v) => v.contaId), ...historico.map((h) => h.contaId)].filter((c): c is string => c !== null))]
  let pagamentos: PagamentoDeConta[] = []
  if (contaIds.length > 0) {
    const { data, error } = await db.from('pagamentos_conta').select('conta_id, competencia, valor_real, pago_em, transacao_id').in('conta_id', contaIds).limit(1000)
    if (error && !tabelaAusente(error)) falha('ler os pagamentos', error)
    pagamentos = (data ?? []).map((p) => ({ contaId: String(p.conta_id), competencia: String(p.competencia), valorReal: Number(p.valor_real), pagoEm: String(p.pago_em), transacaoId: p.transacao_id ? String(p.transacao_id) : null }))
  }
  return { vencimentos, historico, pagamentos }
}

// Vencimentos do veículo (a tela abre normalmente, sem eles, se a migration ainda não foi aplicada).
export async function listarVencimentosDoVeiculo(db: SupabaseClient, veiculoId: string): Promise<VencimentosLidos> {
  const { data, error } = await db.from('veiculo_vencimentos').select(COLUNAS).eq('veiculo_id', veiculoId).limit(100)
  if (error) {
    if (tabelaAusente(error)) return VAZIO
    falha('ler os vencimentos', error)
  }
  return completar(db, (data ?? []).map(vencimentoDe).filter((v): v is Vencimento => v !== null))
}

// A CNH de quem está logado (mora na casa pessoal; o RLS só mostra a própria).
export async function listarCnh(db: SupabaseClient): Promise<VencimentosLidos> {
  const { data, error } = await db.from('veiculo_vencimentos').select(COLUNAS).eq('tipo', 'cnh').limit(10)
  if (error) {
    if (tabelaAusente(error)) return VAZIO
    falha('ler a CNH', error)
  }
  return completar(db, (data ?? []).map(vencimentoDe).filter((v): v is Vencimento => v !== null))
}

export function criarVencimentosRepo(usuarioDb: SupabaseClient, servicoDb: SupabaseClient, espaco?: Espaco): VencimentosRepo {
  const pers = criarPersonalizacaoRepo(usuarioDb, servicoDb, espaco)
  return {
    obterCasaId: () => pers.obterCasaId(),
    async casaPessoalId() {
      return (await listarCasas(usuarioDb)).find((c) => c.tipo === 'pessoal')?.id ?? null
    },
    async veiculo(id) {
      const { data, error } = await usuarioDb.from('veiculos').select('casa_id, apelido, arquivado_em').eq('id', id).maybeSingle()
      if (error) falha('ler o veículo', error)
      return data ? { casaId: String(data.casa_id), apelido: String(data.apelido), arquivado: data.arquivado_em !== null } : null
    },
    async vencimento(id) {
      const { data, error } = await usuarioDb.from('veiculo_vencimentos').select('casa_id, veiculo_id, tipo, nome, vence_em, conta_a_pagar_id, veiculos(apelido)').eq('id', id).maybeSingle()
      if (error) falha('ler o vencimento', error)
      if (!data || !ehTipoVencimento(data.tipo)) return null
      const v = data.veiculos as { apelido?: unknown } | { apelido?: unknown }[] | null
      const apelido = (Array.isArray(v) ? v[0]?.apelido : v?.apelido) ?? null
      return { casaId: String(data.casa_id), veiculoId: data.veiculo_id ? String(data.veiculo_id) : null, apelido: apelido ? String(apelido) : null, tipo: data.tipo, nome: data.nome ? String(data.nome) : null, venceEm: String(data.vence_em), contaId: data.conta_a_pagar_id ? String(data.conta_a_pagar_id) : null }
    },
    async doVeiculo(veiculoId) {
      const { data, error } = await usuarioDb.from('veiculo_vencimentos').select('tipo, nome').eq('veiculo_id', veiculoId).limit(100)
      if (error) falha('ler os vencimentos', error)
      return (data ?? []).filter((r) => ehTipoVencimento(r.tipo)).map((r) => ({ tipo: r.tipo as Vencimento['tipo'], nome: r.nome ? String(r.nome) : null }))
    },
    async temCnh(casaId) {
      const { count, error } = await usuarioDb.from('veiculo_vencimentos').select('id', { count: 'exact', head: true }).eq('casa_id', casaId).eq('tipo', 'cnh')
      if (error) falha('conferir a CNH', error)
      return (count ?? 0) > 0
    },
    async contasAbertasDoVeiculo(veiculoId) {
      const { data, error } = await usuarioDb.from('veiculo_vencimentos').select('conta_a_pagar_id').eq('veiculo_id', veiculoId).not('conta_a_pagar_id', 'is', null).limit(100)
      if (error) falha('ler as contas dos vencimentos', error)
      const ids = (data ?? []).map((r) => String(r.conta_a_pagar_id))
      if (ids.length === 0) return []
      const pg = await usuarioDb.from('pagamentos_conta').select('conta_id').in('conta_id', ids).limit(1000)
      if (pg.error) falha('ler os pagamentos', pg.error)
      const pagas = new Set((pg.data ?? []).map((r) => String(r.conta_id)))
      return ids.filter((i) => !pagas.has(i))
    },
    async criar(casaId, v) {
      const { error } = await servicoDb.from('veiculo_vencimentos').insert({ casa_id: casaId, veiculo_id: v.veiculoId, tipo: v.tipo, nome: v.nome, vence_em: v.venceEm })
      if (error) falha('salvar o vencimento', error)
    },
    async renovar(id, e) {
      const h = await servicoDb.from('veiculo_vencimento_historico').insert({ casa_id: e.casaId, vencimento_id: id, venceu_em: e.antiga.venceuEm, conta_a_pagar_id: e.antiga.contaId }).select('id').single()
      if (h.error) falha('guardar o histórico', h.error)
      const { error } = await servicoDb.from('veiculo_vencimentos').update({ vence_em: e.novaData, conta_a_pagar_id: null }).eq('id', id)
      if (error) {
        await servicoDb.from('veiculo_vencimento_historico').delete().eq('id', h.data.id)
        falha('renovar o vencimento', error)
      }
    },
    async corrigir(id, data) {
      const { error } = await servicoDb.from('veiculo_vencimentos').update({ vence_em: data }).eq('id', id)
      if (error) falha('corrigir a data', error)
    },
    async apagar(id) {
      const { error } = await servicoDb.from('veiculo_vencimentos').delete().eq('id', id)
      if (error) falha('apagar o vencimento', error)
    },
    async criarConta(casaId, n) {
      const { data, error } = await servicoDb.from('contas_a_pagar').insert({
        casa_id: casaId, nome: n.nome, grupo: n.grupo, sub: n.sub, recorrencia: n.recorrencia, dia: n.dia, mes: n.mes,
        data_avulsa: n.dataAvulsa, valor_estimado: n.valorEstimado, inicio: n.inicio,
      }).select('id').single()
      if (error) falha('criar a conta a pagar', error)
      return String(data.id)
    },
    async apagarConta(id) {
      const { error } = await servicoDb.from('contas_a_pagar').delete().eq('id', id)
      if (error) falha('desfazer a conta a pagar', error)
    },
    async ligarConta(id, contaId) {
      const { error } = await servicoDb.from('veiculo_vencimentos').update({ conta_a_pagar_id: contaId }).eq('id', id)
      if (error) falha('ligar a conta ao vencimento', error)
    },
  }
}
