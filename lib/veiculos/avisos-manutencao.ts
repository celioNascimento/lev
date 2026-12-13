import type { Aviso } from '@/lib/financas/contas-a-pagar-push'
import { formatarKm } from './formatar'
import { diasEntre, MARGEM_KM, statusDoPlano } from './manutencao'
import type { TipoVeiculo } from './tipos'

// Regras puras dos avisos de CNH e de manutenção no celular (docs/passagem-avisos-cnh-manutencao.md). Sem banco, sem rede e sem relógio:
// quem chama diz que dia é. Decisões do Célio (13/12):
//  - CNH: 90, 30 e 7 dias no resumo das 8h; véspera, dia e vencida em aviso próprio (vencida avisa uma vez, no dia seguinte);
//  - manutenção por data: 30 ("perto") e 7 dias no resumo; véspera, dia e atrasada em aviso próprio;
//  - manutenção por km: avisa na hora do registro de km (perto e atrasada), mostrando quantos km faltam ou passaram;
//  - por ciclo de cada item (o último serviço registrado): um aviso de "perto" e um de "atrasada", vale o que chegar primeiro (km ou data);
//  - item sem registro nunca avisa; veículo arquivado nunca avisa;
//  - lembrete de km: 30 dias sem registro de km, uma vez, no resumo, só se o veículo tem item por km com serviço registrado.

export const URL_DOS_VEICULOS = '/veiculos'
export const DIAS_SEM_KM_PARA_LEMBRAR = 30
// "Perto" e "atrasada" são estados (não um dia exato): as chaves ficam guardadas por mais que um ciclo de 12 meses, senão o aviso se repetiria toda semana.
export const PREFIXO_DAS_CHAVES_DE_MANUTENCAO = 'manut:'
export const DIAS_DE_GUARDA_DAS_CHAVES_DE_MANUTENCAO = 400

// ---------- CNH ----------

export type CnhParaAvisar = { id: string; venceEm: string; contaId: string | null }
export type MarcoDeCnh = 'noventa' | 'trinta' | 'sete' | 'vespera' | 'dia' | 'vencido'
const DIAS_DO_MARCO_DA_CNH: Record<MarcoDeCnh, number> = { noventa: 90, trinta: 30, sete: 7, vespera: 1, dia: 0, vencido: -1 }
const MARCOS_DA_CNH = Object.keys(DIAS_DO_MARCO_DA_CNH) as MarcoDeCnh[]

export type EventoDeCnh = { marco: MarcoDeCnh; chave: string; cnhId: string; texto: string }
export const ehAvisoSeparadoDeCnh = (marco: MarcoDeCnh): boolean => marco === 'vespera' || marco === 'dia' || marco === 'vencido'

const dias = (n: number) => `${n} ${n === 1 ? 'dia' : 'dias'}`

function textoDaCnh(marco: MarcoDeCnh, n: number): string {
  if (marco === 'dia') return 'Sua CNH vence hoje'
  if (marco === 'vespera') return 'Sua CNH vence amanhã'
  if (marco === 'vencido') return 'Sua CNH venceu ontem'
  return `Sua CNH vence em ${dias(n)}`
}

// A chave inclui a data: renovar (nova data) recomeça a sequência. CNH com conta a pagar ligada não avisa (quem avisa é o aviso de contas).
export function eventosDeCnh(cnhs: readonly CnhParaAvisar[], hoje: string): EventoDeCnh[] {
  const eventos: EventoDeCnh[] = []
  for (const c of cnhs) {
    if (c.contaId !== null) continue
    const n = diasEntre(hoje, c.venceEm)
    const marco = MARCOS_DA_CNH.find((m) => DIAS_DO_MARCO_DA_CNH[m] === n)
    if (!marco) continue
    eventos.push({ marco, chave: `cnh:${c.id}:${c.venceEm}:${marco}`, cnhId: c.id, texto: textoDaCnh(marco, n) })
  }
  return eventos
}

export function avisoDeCnh(ev: EventoDeCnh): Aviso {
  const titulo = ev.marco === 'vencido' ? 'CNH vencida' : ev.marco === 'dia' ? 'CNH vence hoje' : 'CNH vence amanhã'
  return { titulo, corpo: ev.texto, url: URL_DOS_VEICULOS, tag: `cnh-${ev.cnhId}-${ev.marco}` }
}

// ---------- Manutenção ----------

export type PlanoParaAvisar = { planoId: string; nome: string; aCadaKm: number | null; aCadaMeses: number | null; ultimo: { data: string; km: number } | null }
export type VeiculoParaAvisar = {
  id: string
  apelido: string | null
  tipo: TipoVeiculo
  arquivado: boolean
  kmAtual: { km: number; data: string } | null
  planos: PlanoParaAvisar[]
}

export type FaseDeManutencao = 'perto' | 'sete' | 'vespera' | 'dia' | 'atrasada' | 'lembrete_km'

export type EventoDeManutencao = {
  fase: FaseDeManutencao
  chave: string
  veiculoId: string
  texto: string
  // Reservado (para não repetir depois), mas sem texto: outro aviso do mesmo item já cobre o dia.
  silencioso: boolean
}

export const ehAvisoSeparadoDeManutencao = (fase: FaseDeManutencao): boolean => fase === 'vespera' || fase === 'dia' || fase === 'atrasada'

const nomeDoItem = (p: PlanoParaAvisar, v: VeiculoParaAvisar) => (v.apelido ? `${p.nome} · ${v.apelido}` : p.nome)

function trechoDoStatus(s: ReturnType<typeof statusDoPlano>): string {
  if (s.motivo === 'km' && s.kmFaltam !== null) return s.kmFaltam < 0 ? `passou ${formatarKm(-s.kmFaltam)}` : `faltam ${formatarKm(s.kmFaltam)}`
  const d = s.diasFaltam
  if (d === null) return 'está na hora'
  if (d < 0) return `venceu há ${dias(-d)}`
  if (d === 0) return 'vence hoje'
  if (d === 1) return 'vence amanhã'
  return `vence em ${dias(d)}`
}

// O que merece aviso hoje para um veículo.
// `soKm`: depois de um registro de km (aviso na hora) só importa o que o km mudou; a data fica para o resumo das 8h.
export function eventosDeManutencao(v: VeiculoParaAvisar, hoje: string, opcoes: { soKm?: boolean } = {}): EventoDeManutencao[] {
  if (v.arquivado) return []
  const eventos: EventoDeManutencao[] = []
  for (const p of v.planos) {
    if (!p.ultimo) continue // sem registro nunca avisa
    const plano = { id: p.planoId, nome: p.nome, aCadaKm: p.aCadaKm, aCadaMeses: p.aCadaMeses }
    const status = statusDoPlano({ plano, ultimo: p.ultimo, kmAtual: v.kmAtual?.km ?? null, hoje, tipo: v.tipo })
    const ciclo = `manut:${p.planoId}:${p.ultimo.data}:${p.ultimo.km}`
    const nome = nomeDoItem(p, v)
    const kmFaltam = status.kmFaltam
    const texto = (s: ReturnType<typeof statusDoPlano>) => `${nome}: ${trechoDoStatus(s)}`

    if (opcoes.soKm) {
      if (kmFaltam === null) continue
      const comoKm = { ...status, motivo: 'km' as const }
      if (kmFaltam < 0) eventos.push({ fase: 'atrasada', chave: `${ciclo}:atrasada`, veiculoId: v.id, texto: texto(comoKm), silencioso: false })
      else if (kmFaltam <= MARGEM_KM[v.tipo]) eventos.push({ fase: 'perto', chave: `${ciclo}:perto`, veiculoId: v.id, texto: texto(comoKm), silencioso: false })
      continue
    }

    if (status.estado === 'atrasada') {
      eventos.push({ fase: 'atrasada', chave: `${ciclo}:atrasada`, veiculoId: v.id, texto: texto(status), silencioso: false })
      continue
    }
    const d = status.diasFaltam
    const lembreteDeData = d === 7 ? 'sete' : d === 1 ? 'vespera' : d === 0 ? 'dia' : null
    if (lembreteDeData) {
      eventos.push({ fase: lembreteDeData, chave: `${ciclo}:${lembreteDeData}`, veiculoId: v.id, texto: texto({ ...status, motivo: 'data' }), silencioso: false })
    }
    if (status.estado === 'perto') {
      // Se um lembrete de data sai hoje, o "perto" só é reservado (não repete amanhã); senão é a frase do resumo.
      eventos.push({ fase: 'perto', chave: `${ciclo}:perto`, veiculoId: v.id, texto: texto(status), silencioso: lembreteDeData !== null })
    }
  }

  const kmAtual = v.kmAtual
  const temItemPorKm = v.planos.some((p) => p.aCadaKm !== null && p.ultimo !== null)
  if (!opcoes.soKm && kmAtual && temItemPorKm) {
    const sem = diasEntre(kmAtual.data, hoje)
    if (sem >= DIAS_SEM_KM_PARA_LEMBRAR) {
      const nome = v.apelido ?? 'Seu veículo'
      eventos.push({ fase: 'lembrete_km', chave: `manut:km:${v.id}:${kmAtual.data}`, veiculoId: v.id, texto: `${nome}: sem registro de km há ${dias(sem)}`, silencioso: false })
    }
  }
  return eventos
}

const TITULOS: Record<FaseDeManutencao, string> = {
  perto: 'Manutenção chegando',
  sete: 'Manutenção chegando',
  vespera: 'Manutenção amanhã',
  dia: 'Manutenção hoje',
  atrasada: 'Manutenção atrasada',
  lembrete_km: 'Atualize o km',
}

export function avisoDeManutencao(ev: EventoDeManutencao): Aviso {
  return { titulo: TITULOS[ev.fase], corpo: ev.texto, url: `${URL_DOS_VEICULOS}/${ev.veiculoId}`, tag: `manut-${ev.chave}` }
}
