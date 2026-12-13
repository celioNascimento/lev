import type { SupabaseClient } from '@supabase/supabase-js'
import type { CnhParaAvisar, PlanoParaAvisar, VeiculoParaAvisar } from '@/lib/veiculos/avisos-manutencao'
import { kmAtual, registrosDeKm } from '@/lib/veiculos/km'
import { ehTipoVeiculo } from '@/lib/veiculos/tipos'
import { TABELA_AUSENTE } from './contas-a-pagar-repo'
import { lerCasasComAviso } from './avisos-cartao-repo'
import type { Envio } from './avisos-compromissos'
import type { AvisosManutencaoRepo } from './avisos-manutencao'

// Cliente de SERVIÇO (cron e aviso na hora, sem pessoa logada). Lê só a casa pedida (filtro explícito por casa_id).
// Tabela ausente (migration não aplicada) = sem aviso.

function falha(acao: string, erro: { message: string }): never {
  throw new Error(`Falha ao ${acao}: ${erro.message}`)
}

type Linha = Record<string, unknown>

async function ler(db: SupabaseClient, tabela: string, colunas: string, casaId: string, veiculoId?: string): Promise<Linha[]> {
  let q = db.from(tabela).select(colunas).eq('casa_id', casaId).limit(5000)
  if (veiculoId) q = q.eq('veiculo_id', veiculoId)
  const { data, error } = await q
  if (error) {
    if (error.code && TABELA_AUSENTE.has(error.code)) return []
    falha(`ler ${tabela}`, error)
  }
  return (data ?? []) as unknown as Linha[]
}

const porVeiculo = (linhas: Linha[]) => {
  const mapa = new Map<string, Linha[]>()
  for (const l of linhas) {
    const id = String(l.veiculo_id)
    mapa.set(id, [...(mapa.get(id) ?? []), l])
  }
  return mapa
}

export function criarAvisosManutencaoRepo(
  db: SupabaseClient,
  base: { preferencias: AvisosManutencaoRepo['preferencias']; reservar: (envios: Envio[]) => Promise<Envio[]> },
): AvisosManutencaoRepo {
  return {
    casas: () => lerCasasComAviso(db),

    async veiculos(casaId, veiculoId) {
      let q = db.from('veiculos').select('id, apelido, tipo, arquivado_em').eq('casa_id', casaId).is('arquivado_em', null).limit(100)
      if (veiculoId) q = q.eq('id', veiculoId)
      const { data, error } = await q
      if (error) {
        if (error.code && TABELA_AUSENTE.has(error.code)) return []
        falha('ler os veículos', error)
      }
      if (!data || data.length === 0) return []
      const [planos, feitos, leituras, abastecimentos] = await Promise.all([
        ler(db, 'veiculo_planos', 'id, veiculo_id, nome, a_cada_km, a_cada_meses', casaId, veiculoId),
        ler(db, 'veiculo_manutencoes', 'servico_id, plano_id, veiculo_id, data, km', casaId, veiculoId),
        ler(db, 'veiculo_leituras', 'id, veiculo_id, data, km', casaId, veiculoId),
        ler(db, 'veiculo_abastecimentos', 'id, veiculo_id, data, km', casaId, veiculoId),
      ])
      const planosDe = porVeiculo(planos)
      const feitosDe = porVeiculo(feitos)
      const leiturasDe = porVeiculo(leituras)
      const abastecimentosDe = porVeiculo(abastecimentos)

      const lista: VeiculoParaAvisar[] = []
      for (const r of data) {
        if (!ehTipoVeiculo(r.tipo)) continue
        const id = String(r.id)
        const itens = feitosDe.get(id) ?? []
        // O serviço mais recente de cada item (pela data; no mesmo dia, o de maior km).
        const ultimos = new Map<string, { data: string; km: number }>()
        for (const i of itens) {
          if (!i.plano_id) continue
          const chave = String(i.plano_id)
          const atual = ultimos.get(chave)
          const d = String(i.data)
          const km = Number(i.km)
          if (!atual || d > atual.data || (d === atual.data && km > atual.km)) ultimos.set(chave, { data: d, km })
        }
        const servicos = new Map<string, { servicoId: string; data: string; km: number }>()
        for (const i of itens) servicos.set(String(i.servico_id), { servicoId: String(i.servico_id), data: String(i.data), km: Number(i.km) })
        const registros = registrosDeKm(
          (leiturasDe.get(id) ?? []).map((l) => ({ id: String(l.id), data: String(l.data), km: Number(l.km) })),
          (abastecimentosDe.get(id) ?? []).map((a) => ({ id: String(a.id), data: String(a.data), km: Number(a.km), quantidade: 0, tanqueCheio: false })),
          [...servicos.values()],
        )
        const planosDoVeiculo: PlanoParaAvisar[] = (planosDe.get(id) ?? []).map((p) => ({
          planoId: String(p.id),
          nome: String(p.nome),
          aCadaKm: p.a_cada_km === null ? null : Number(p.a_cada_km),
          aCadaMeses: p.a_cada_meses === null ? null : Number(p.a_cada_meses),
          ultimo: ultimos.get(String(p.id)) ?? null,
        }))
        lista.push({ id, apelido: r.apelido ? String(r.apelido) : null, tipo: r.tipo, arquivado: false, kmAtual: kmAtual(registros), planos: planosDoVeiculo })
      }
      return lista
    },

    async cnhs(casaId) {
      const { data, error } = await db.from('veiculo_vencimentos').select('id, vence_em, conta_a_pagar_id').eq('casa_id', casaId).eq('tipo', 'cnh').limit(10)
      if (error) {
        if (error.code && TABELA_AUSENTE.has(error.code)) return []
        falha('ler a CNH', error)
      }
      return (data ?? []).map((r): CnhParaAvisar => ({ id: String(r.id), venceEm: String(r.vence_em), contaId: r.conta_a_pagar_id ? String(r.conta_a_pagar_id) : null }))
    },

    preferencias: base.preferencias,
    reservar: base.reservar,
  }
}
