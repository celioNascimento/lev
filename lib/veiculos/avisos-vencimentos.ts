import type { Aviso } from '@/lib/financas/contas-a-pagar-push'
import { diasEntre } from './manutencao'
import { nomeDaConta, type TipoVencimento } from './vencimentos'

// Regras puras dos avisos de vencimento de veículo no celular (docs/passagem-avisos-vencimentos.md). Sem banco, sem rede e sem relógio:
// quem chama diz que dia é. Decisões do Célio (13/12):
//  - IPVA, licenciamento, seguro e "Outro" (CNH e manutenção ficam de fora deste grupo);
//  - 30 e 7 dias antes: no resumo das 8h; véspera e dia: aviso separado, às 8h; vencido: aviso separado, uma vez, no dia seguinte;
//  - vencimento que já tem conta a pagar ligada não avisa (quem avisa é o aviso de contas); veículo arquivado também não;
//  - sem valor no texto (o vencimento não guarda valor).

export const URL_DOS_VEICULOS = '/veiculos'
export const PREFIXO_DAS_CHAVES_DE_VENCIMENTO = 'venc:'

export type VencimentoParaAvisar = {
  id: string
  veiculoId: string
  apelido: string | null
  tipo: Exclude<TipoVencimento, 'cnh'>
  nome: string | null
  venceEm: string // AAAA-MM-DD
  contaId: string | null
  arquivado: boolean
}

export type MarcoDeVencimento = 'trinta' | 'sete' | 'vespera' | 'dia' | 'vencido'

// Dias que faltam (positivo) ou passaram (negativo) em cada marco.
const DIAS_DO_MARCO: Record<MarcoDeVencimento, number> = { trinta: 30, sete: 7, vespera: 1, dia: 0, vencido: -1 }
const MARCOS = Object.keys(DIAS_DO_MARCO) as MarcoDeVencimento[]

export type EventoDeVencimento = { marco: MarcoDeVencimento; chave: string; vencimentoId: string; veiculoId: string; texto: string; dias: number }

export const ehAvisoSeparadoDeVencimento = (marco: MarcoDeVencimento): boolean => marco === 'vespera' || marco === 'dia' || marco === 'vencido'

const plural = (n: number) => `${n} ${n === 1 ? 'dia' : 'dias'}`

// "IPVA · Gol vence em 7 dias"
function textoDoMarco(v: VencimentoParaAvisar, marco: MarcoDeVencimento, dias: number): string {
  const nome = nomeDaConta(v, v.apelido)
  if (marco === 'dia') return `${nome} vence hoje`
  if (marco === 'vespera') return `${nome} vence amanhã`
  if (marco === 'vencido') return `${nome} venceu ontem`
  return `${nome} vence em ${plural(dias)}`
}

// O que merece aviso hoje. A chave inclui a data do vencimento: renovar (nova data) recomeça a sequência.
export function eventosDeVencimento(vencimentos: readonly VencimentoParaAvisar[], hoje: string): EventoDeVencimento[] {
  const eventos: EventoDeVencimento[] = []
  for (const v of vencimentos) {
    if (v.arquivado || v.contaId !== null) continue
    const dias = diasEntre(hoje, v.venceEm)
    const marco = MARCOS.find((m) => DIAS_DO_MARCO[m] === dias)
    if (!marco) continue
    eventos.push({ marco, chave: `${PREFIXO_DAS_CHAVES_DE_VENCIMENTO}${v.id}:${v.venceEm}:${marco}`, vencimentoId: v.id, veiculoId: v.veiculoId, texto: textoDoMarco(v, marco, dias), dias })
  }
  return eventos
}

// Aviso próprio (fora do resumo): véspera, dia e vencido.
export function avisoDeVencimento(ev: EventoDeVencimento): Aviso {
  const titulo = ev.marco === 'vencido' ? 'Vencimento atrasado' : ev.marco === 'dia' ? 'Vencimento hoje' : 'Vencimento amanhã'
  return { titulo, corpo: ev.texto, url: `${URL_DOS_VEICULOS}/${ev.veiculoId}`, tag: `venc-${ev.vencimentoId}-${ev.marco}` }
}

// Frase curta para o resumo das 8h (30 e 7 dias).
export const linhaDoResumoDeVencimento = (ev: EventoDeVencimento): string => ev.texto
