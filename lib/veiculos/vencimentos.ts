// O que vence no veículo (IPVA, licenciamento, seguro, itens "outro") e a CNH da pessoa. Funções puras, sem rede.
import type { TipoGasto } from './gastos'
import { diasEntre, MARGEM_DIAS, somarMeses } from './manutencao'

export const TIPOS_VENCIMENTO = ['ipva', 'licenciamento', 'seguro', 'outro', 'cnh'] as const
export type TipoVencimento = (typeof TIPOS_VENCIMENTO)[number]

// Os que um veículo pode ter (a CNH é da pessoa, não do veículo). IPVA, licenciamento e seguro: um de cada. "Outro": quantos quiser, com nome.
export const TIPOS_DO_VEICULO = ['ipva', 'licenciamento', 'seguro', 'outro'] as const
export const TIPOS_FIXOS = ['ipva', 'licenciamento', 'seguro'] as const

export const ROTULO_VENCIMENTO: Record<TipoVencimento, string> = { ipva: 'IPVA', licenciamento: 'Licenciamento', seguro: 'Seguro', outro: 'Outro', cnh: 'CNH' }

export const ehTipoVencimento = (v: unknown): v is TipoVencimento => (TIPOS_VENCIMENTO as readonly unknown[]).includes(v)
export const ehTipoDoVeiculo = (v: unknown): v is (typeof TIPOS_DO_VEICULO)[number] => (TIPOS_DO_VEICULO as readonly unknown[]).includes(v)

// O tipo de gasto do veículo que o pagamento vira nos Custos.
export const tipoDoGasto = (tipo: TipoVencimento): TipoGasto => (tipo === 'ipva' || tipo === 'licenciamento' || tipo === 'seguro' ? tipo : 'outros')

export type Vencimento = { id: string; tipo: TipoVencimento; nome: string | null; venceEm: string; contaId: string | null }
export type VencimentoAntigo = { vencimentoId: string; venceuEm: string; contaId: string | null }
export type PagamentoDeConta = { contaId: string; competencia: string; valorReal: number; pagoEm: string; transacaoId: string | null }

export const nomeDoVencimento = (v: Pick<Vencimento, 'tipo' | 'nome'>): string => (v.tipo === 'outro' && v.nome ? v.nome : ROTULO_VENCIMENTO[v.tipo])

// Nome da conta a pagar criada a partir do vencimento (ex.: "IPVA · Carro da família", "CNH").
export const nomeDaConta = (v: Pick<Vencimento, 'tipo' | 'nome'>, apelido: string | null): string => (apelido ? `${nomeDoVencimento(v)} · ${apelido}` : nomeDoVencimento(v)).slice(0, 60)

export type EstadoVencimento = 'vencido' | 'perto' | 'em_dia' | 'pago'
export const ROTULO_ESTADO_VENCIMENTO: Record<EstadoVencimento, string> = { vencido: 'Vencido', perto: 'Perto', em_dia: 'Em dia', pago: 'Pago' }

// Vencido = passou da data; perto = faltam até 30 dias (a mesma margem da manutenção); pago = a conta ligada já foi paga.
export function statusDoVencimento(venceEm: string, hoje: string, pago: boolean): { estado: EstadoVencimento; dias: number } {
  const dias = diasEntre(hoje, venceEm)
  if (pago) return { estado: 'pago', dias }
  if (dias < 0) return { estado: 'vencido', dias }
  return { estado: dias <= MARGEM_DIAS ? 'perto' : 'em_dia', dias }
}

const plural = (n: number) => `${n} ${n === 1 ? 'dia' : 'dias'}`

export function textoDoVencimento(dias: number): string {
  if (dias === 0) return 'Vence hoje'
  if (dias === 1) return 'Vence amanhã'
  return dias > 0 ? `Vence em ${plural(dias)}` : `Venceu há ${plural(-dias)}`
}

// A nova data sugerida ao renovar: um ano depois do vencimento anterior.
export const renovacaoSugerida = (venceEm: string): string => somarMeses(venceEm, 12)
