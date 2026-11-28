import { FUSO, diaLocal, mesLocal } from './classificar'

const MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro']

export const mesValido = (m: unknown): m is string => typeof m === 'string' && /^\d{4}-(0[1-9]|1[0-2])$/.test(m)

// Mês pedido na URL: só vale se for AAAA-MM e não passar de `limite` (por padrão, o mês de hoje;
// para a previsão, 12 meses à frente); senão, o mês de hoje.
export function resolverMes(pedido: unknown, hoje: string, limite: string = hoje): string {
  return mesValido(pedido) && pedido <= limite ? pedido : hoje
}

export const mesAtual = (agora: number): string => mesLocal(new Date(agora).toISOString(), FUSO)

export function deslocarMes(mes: string, delta: number): string {
  const [a, m] = mes.split('-').map(Number)
  const total = a * 12 + (m - 1) + delta
  return `${Math.floor(total / 12)}-${String((total % 12) + 1).padStart(2, '0')}`
}

export function rotuloMes(mes: string): string {
  const [a, m] = mes.split('-').map(Number)
  return `${MESES[m - 1]} de ${a}`
}

// Primeiro instante (UTC) do mês de São Paulo, com folga de um dia para trás. O filtro fino
// por mês é feito depois, no fuso certo; aqui só limitamos o que vem do banco.
export function inicioBusca(mes: string): string {
  const [a, m] = mes.split('-').map(Number)
  return new Date(Date.UTC(a, m - 1, 1) - 86_400_000).toISOString()
}

// Mês de hoje no fuso de São Paulo. Só chamar depois de ler a sessão (que já espera o pedido).
export const mesDeHoje = (): string => mesAtual(Date.now())

// Dia de hoje (AAAA-MM-DD) no fuso de São Paulo. Mesma regra: só depois de ler a sessão.
export const diaDeHoje = (): string => diaLocal(new Date().toISOString())
