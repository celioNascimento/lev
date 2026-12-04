// Manutenção do veículo: itens que a pessoa confirmou (planos), serviços feitos e "está na hora". Funções puras, sem banco.
// Os intervalos sugeridos são GENÉRICOS: a pessoa confirma e ajusta conforme o manual do veículo.
import { formatarKm } from './formatar'
import type { TipoVeiculo } from './tipos'

export type Plano = { id: string; nome: string; aCadaKm: number | null; aCadaMeses: number | null }
export type DadosPlano = { nome: string; aCadaKm: number | null; aCadaMeses: number | null }

// Uma linha por item feito. Um serviço com vários itens são várias linhas com o mesmo servicoId.
export type ItemFeito = { id: string; servicoId: string; planoId: string | null; descricao: string; data: string; km: number; gastoId: string | null }
export type Servico = { servicoId: string; data: string; km: number; gastoId: string | null; itens: { id: string; planoId: string | null; descricao: string }[] }

export const SUGESTOES_CARRO: readonly DadosPlano[] = [
  { nome: 'Óleo e filtro', aCadaKm: 10000, aCadaMeses: 12 },
  { nome: 'Pneus', aCadaKm: 40000, aCadaMeses: 60 },
  { nome: 'Freios (pastilhas)', aCadaKm: 30000, aCadaMeses: 24 },
  { nome: 'Revisão geral', aCadaKm: 10000, aCadaMeses: 12 },
  { nome: 'Correia dentada', aCadaKm: 60000, aCadaMeses: 48 },
  { nome: 'Bateria', aCadaKm: null, aCadaMeses: 36 },
]

export const SUGESTOES_MOTO: readonly DadosPlano[] = [
  { nome: 'Óleo', aCadaKm: 4000, aCadaMeses: 6 },
  { nome: 'Corrente e relação', aCadaKm: 15000, aCadaMeses: 24 },
  { nome: 'Pneus', aCadaKm: 15000, aCadaMeses: 36 },
  { nome: 'Freios (pastilhas)', aCadaKm: 10000, aCadaMeses: 12 },
]

export const sugestoesDoTipo = (tipo: TipoVeiculo): readonly DadosPlano[] => (tipo === 'moto' ? SUGESTOES_MOTO : SUGESTOES_CARRO)

// "Perto" = faltam até este tanto de km (moto roda menos entre serviços) ou até 30 dias.
export const MARGEM_KM: Record<TipoVeiculo, number> = { carro: 1000, moto: 500 }
export const MARGEM_DIAS = 30

export type EstadoPlano = 'atrasada' | 'perto' | 'sem_registro' | 'em_dia'

export type StatusPlano = {
  estado: EstadoPlano
  // Km que faltam (negativo = passou do km). Nulo se o plano não tem km, ou se o km atual não é conhecido.
  kmFaltam: number | null
  // Dias que faltam (negativo = passou da data). Nulo se o plano não tem prazo em meses.
  diasFaltam: number | null
  // Do que vale: o que vier primeiro (o mais urgente dos dois).
  motivo: 'km' | 'data' | null
}

const ISO = /^(\d{4})-(\d{2})-(\d{2})/

const diaUTC = (iso: string): number => {
  const m = ISO.exec(iso)
  return m ? Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3])) : Number.NaN
}

// Soma meses a uma data AAAA-MM-DD. Dia 31 + 1 mês cai no último dia do mês seguinte (não "pula" para o mês depois).
export function somarMeses(iso: string, meses: number): string {
  const m = ISO.exec(iso)
  if (!m) return iso
  const total = Number(m[1]) * 12 + (Number(m[2]) - 1) + meses
  const ano = Math.floor(total / 12)
  const mes = total % 12
  const ultimo = new Date(Date.UTC(ano, mes + 1, 0)).getUTCDate()
  const dia = Math.min(Number(m[3]), ultimo)
  return `${String(ano).padStart(4, '0')}-${String(mes + 1).padStart(2, '0')}-${String(dia).padStart(2, '0')}`
}

export const diasEntre = (de: string, ate: string): number => Math.round((diaUTC(ate) - diaUTC(de)) / 86_400_000)

// "Está na hora?": com o último serviço do item, o km atual e o dia de hoje. Vale o que vier primeiro (km ou data).
export function statusDoPlano(e: { plano: Plano; ultimo: { data: string; km: number } | null; kmAtual: number | null; hoje: string; tipo: TipoVeiculo }): StatusPlano {
  const { plano, ultimo } = e
  if (!ultimo) return { estado: 'sem_registro', kmFaltam: null, diasFaltam: null, motivo: null }
  const kmFaltam = plano.aCadaKm !== null && e.kmAtual !== null ? ultimo.km + plano.aCadaKm - e.kmAtual : null
  const diasFaltam = plano.aCadaMeses !== null ? diasEntre(e.hoje, somarMeses(ultimo.data, plano.aCadaMeses)) : null
  const margem = MARGEM_KM[e.tipo]
  const kmAtrasado = kmFaltam !== null && kmFaltam < 0
  const dataAtrasada = diasFaltam !== null && diasFaltam < 0
  const kmPerto = kmFaltam !== null && kmFaltam <= margem
  const dataPerto = diasFaltam !== null && diasFaltam <= MARGEM_DIAS
  if (kmAtrasado || dataAtrasada) return { estado: 'atrasada', kmFaltam, diasFaltam, motivo: kmAtrasado ? 'km' : 'data' }
  if (kmPerto || dataPerto) return { estado: 'perto', kmFaltam, diasFaltam, motivo: kmPerto ? 'km' : 'data' }
  return { estado: 'em_dia', kmFaltam, diasFaltam, motivo: null }
}

const plural = (n: number, um: string, varios: string) => `${n.toLocaleString('pt-BR')} ${n === 1 ? um : varios}`

// Texto curto do status, em português simples ("Faltam 800 km", "Venceu há 3 dias").
export function textoDoStatus(s: StatusPlano): string {
  if (s.estado === 'sem_registro') return 'Sem registro'
  const partes: string[] = []
  if (s.motivo === 'km' && s.kmFaltam !== null) partes.push(s.kmFaltam < 0 ? `Passou ${formatarKm(-s.kmFaltam)}` : `Faltam ${formatarKm(s.kmFaltam)}`)
  if (s.motivo === 'data' && s.diasFaltam !== null) partes.push(s.diasFaltam < 0 ? `Venceu há ${plural(-s.diasFaltam, 'dia', 'dias')}` : s.diasFaltam === 0 ? 'Vence hoje' : `Faltam ${plural(s.diasFaltam, 'dia', 'dias')}`)
  if (partes.length > 0) return partes.join(' · ')
  // Em dia: mostra o que está mais perto de vencer.
  if (s.kmFaltam !== null && (s.diasFaltam === null || s.kmFaltam <= s.diasFaltam * 40)) return `Faltam ${formatarKm(s.kmFaltam)}`
  if (s.diasFaltam !== null) return `Faltam ${plural(s.diasFaltam, 'dia', 'dias')}`
  return 'Em dia'
}

export const ROTULO_ESTADO: Record<EstadoPlano, string> = { atrasada: 'Atrasada', perto: 'Perto', sem_registro: 'Sem registro', em_dia: 'Em dia' }
const ORDEM: Record<EstadoPlano, number> = { atrasada: 0, perto: 1, sem_registro: 2, em_dia: 3 }

// O serviço mais recente de cada plano (pela data; no mesmo dia, o de maior km).
export function ultimoServicoPorPlano(itens: readonly ItemFeito[]): Map<string, { data: string; km: number }> {
  const mapa = new Map<string, { data: string; km: number }>()
  for (const i of itens) {
    if (!i.planoId) continue
    const atual = mapa.get(i.planoId)
    if (!atual || i.data > atual.data || (i.data === atual.data && i.km > atual.km)) mapa.set(i.planoId, { data: i.data, km: i.km })
  }
  return mapa
}

export type PlanoComStatus = { plano: Plano; ultimo: { data: string; km: number } | null; status: StatusPlano }

// Todos os planos com o status, do mais urgente para o menos (atrasada, perto, sem registro, em dia; dentro de cada grupo, por nome).
export function planosComStatus(planos: readonly Plano[], itens: readonly ItemFeito[], kmAtual: number | null, hoje: string, tipo: TipoVeiculo): PlanoComStatus[] {
  const ultimos = ultimoServicoPorPlano(itens)
  return planos
    .map((plano) => {
      const ultimo = ultimos.get(plano.id) ?? null
      return { plano, ultimo, status: statusDoPlano({ plano, ultimo, kmAtual, hoje, tipo }) }
    })
    .sort((a, b) => ORDEM[a.status.estado] - ORDEM[b.status.estado] || a.plano.nome.localeCompare(b.plano.nome, 'pt-BR'))
}

// Quantos planos pedem atenção (atrasados ou perto): o número do ponto de aviso.
export const contarAtencao = (lista: readonly PlanoComStatus[]): number => lista.filter((p) => p.status.estado === 'atrasada' || p.status.estado === 'perto').length

// Junta as linhas por serviço (mesmo servicoId), do mais novo para o mais antigo.
export function agruparServicos(itens: readonly ItemFeito[]): Servico[] {
  const mapa = new Map<string, Servico>()
  for (const i of itens) {
    const s = mapa.get(i.servicoId)
    if (s) s.itens.push({ id: i.id, planoId: i.planoId, descricao: i.descricao })
    else mapa.set(i.servicoId, { servicoId: i.servicoId, data: i.data, km: i.km, gastoId: i.gastoId, itens: [{ id: i.id, planoId: i.planoId, descricao: i.descricao }] })
  }
  return [...mapa.values()].sort((a, b) => (a.data === b.data ? b.km - a.km : a.data < b.data ? 1 : -1))
}
