import { diaLocal, mesLocal } from './classificar'
import { deslocarMes } from './periodo'

// Fechamento e vencimento da fatura do cartão. Funções puras.
// Por padrão a fatura fecha no último dia do mês e vence no dia 7 do mês seguinte.

export type ConfigFatura = {
  fechamento: number | null // dia do mês; null = último dia do mês
  vencimento: number // dia do mês
  // Fechamento de faturas específicas, digitado da fatura do app: { mês do vencimento: 'AAAA-MM-DD' }.
  // O fechamento muda de mês para mês; quando há um digitado, ele vale mais que o dia configurado.
  fechamentos?: Record<string, string>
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

// Fechamento da fatura que vence em `mes` (AAAA-MM): o digitado para aquele mês, ou o calculado pelo dia configurado.
export function fechamentoDaFatura(mes: string, config: ConfigFatura): string {
  const digitado = config.fechamentos?.[mes]
  if (digitado && /^\d{4}-\d{2}-\d{2}$/.test(digitado)) return digitado
  const fecha = config.fechamento ?? 31
  // Fecha no mesmo mês do vencimento só quando o dia de fechamento vem antes do vencimento.
  const mesDoFechamento = config.vencimento > fecha ? mes : deslocarMes(mes, -1)
  return dataNoMes(mesDoFechamento, fecha)
}

// Vencimento da fatura que vence em `mes` (AAAA-MM): o dia configurado, limitado ao último dia do mês.
export const vencimentoDaFatura = (mes: string, config: ConfigFatura): string => dataNoMes(mes, config.vencimento)

// Junta à configuração os fechamentos digitados das faturas de um cartão.
export function comFechamentos(config: ConfigFatura, faturas: { mes: string; fechamento: string | null }[]): ConfigFatura {
  const fechamentos = Object.fromEntries(faturas.flatMap((f) => (f.fechamento ? [[f.mes, f.fechamento]] : [])))
  return Object.keys(fechamentos).length > 0 ? { ...config, fechamentos } : config
}

// Mês em que a compra sai da conta (quando a fatura vence). Se o Pluggy já disse o mês da fatura, vale ele.
// A compra entra na primeira fatura que ainda não tinha fechado no dia dela; a feita NO dia do fechamento vai para a próxima.
export function mesDoCaixa(dataISO: string, config: ConfigFatura, faturaMes?: string | null): string {
  if (mesValido(faturaMes)) return faturaMes
  const dia = diaLocal(dataISO)
  let fatura = deslocarMes(mesLocal(dataISO), -1)
  for (let i = 0; i < 4 && dia >= fechamentoDaFatura(fatura, config); i++) fatura = deslocarMes(fatura, 1)
  return fatura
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
