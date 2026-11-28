import { diaLocal, mesLocal } from './classificar'
import { deslocarMes } from './periodo'

// Fechamento e vencimento da fatura do cartão. Funções puras.
// Por padrão a fatura fecha no último dia do mês e vence no dia 7 do mês seguinte.

export type ConfigFatura = {
  fechamento: number | null // dia do mês; null = último dia do mês
  vencimento: number // dia do mês
}

export const CONFIG_PADRAO: ConfigFatura = { fechamento: null, vencimento: 7 }

// Como o cartão entra nos totais por padrão: no mês da compra, ou no mês em que a fatura vence (o "próximo").
export type ContarFatura = 'compra' | 'vencimento'
export type ConfigCartao = ConfigFatura & { contar: ContarFatura }
export const CONTAR_PADRAO: ContarFatura = 'compra'

export const contarValido = (v: unknown): v is ContarFatura => v === 'compra' || v === 'vencimento'

const mesValido = (m: unknown): m is string => typeof m === 'string' && /^\d{4}-(0[1-9]|1[0-2])$/.test(m)

export function diasNoMesDe(mes: string): number {
  const [a, m] = mes.split('-').map(Number)
  return new Date(Date.UTC(a, m, 0)).getUTCDate()
}

const dataNoMes = (mes: string, dia: number) => `${mes}-${String(Math.min(dia, diasNoMesDe(mes))).padStart(2, '0')}`

// O que o Pluggy informar (dias da conta do cartão) vale mais que o que a pessoa cadastrou.
export function configEfetiva(
  usuario: ConfigFatura | null,
  pluggy: { fechamentoISO?: string | null; vencimentoISO?: string | null } = {},
): ConfigFatura {
  const base = usuario ?? CONFIG_PADRAO
  const dia = (iso?: string | null) => (iso && /^\d{4}-\d{2}-\d{2}/.test(iso) ? Number(iso.slice(8, 10)) : null)
  return { fechamento: dia(pluggy.fechamentoISO) ?? base.fechamento, vencimento: dia(pluggy.vencimentoISO) ?? base.vencimento }
}

// Mês em que a compra sai da conta (quando a fatura vence). Se o Pluggy já disse o mês da fatura, vale ele.
export function mesDoCaixa(dataISO: string, config: ConfigFatura, faturaMes?: string | null): string {
  if (mesValido(faturaMes)) return faturaMes
  const mes = mesLocal(dataISO)
  const dia = Number(diaLocal(dataISO).slice(8, 10))
  const fecha = config.fechamento ?? 31
  const mesDoFechamento = dia <= fecha ? mes : deslocarMes(mes, 1)
  // Vence no mesmo mês do fechamento só quando o dia de vencimento vem depois do fechamento.
  return config.vencimento > fecha ? mesDoFechamento : deslocarMes(mesDoFechamento, 1)
}

// Próximo vencimento a partir de hoje (AAAA-MM-DD): o dia de vencimento deste mês, se ainda não passou, senão o do próximo.
export function proximoVencimento(hoje: string, config: ConfigFatura): string {
  const mes = hoje.slice(0, 7)
  const desteMes = dataNoMes(mes, config.vencimento)
  return desteMes >= hoje ? desteMes : dataNoMes(deslocarMes(mes, 1), config.vencimento)
}

// "2026-12-07" -> "07/12"
export const diaMes = (aaaaMmDd: string): string => `${aaaaMmDd.slice(8, 10)}/${aaaaMmDd.slice(5, 7)}`

export function descreverConfig(c: ConfigFatura): string {
  return `A fatura fecha ${c.fechamento === null ? 'no último dia do mês' : `no dia ${c.fechamento}`} e vence no dia ${c.vencimento}.`
}
