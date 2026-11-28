import { FUSO, diaLocal } from './classificar'

const reais = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' })

const reaisCurto = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL', maximumFractionDigits: 0 })

// Sem centavos, para etiquetas pequenas ("R$ 1.234").
export const formatarReaisCurto = (n: number): string => reaisCurto.format(n).replace(/\u00a0/g, ' ')

export const formatarReais = (n: number): string => reais.format(n).replace(/ /g, ' ')

const dia = new Intl.DateTimeFormat('pt-BR', { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'UTC' })

// "2026-11-27" -> "sex., 27 de nov."
export const formatarDia = (aaaaMmDd: string): string => dia.format(new Date(`${aaaaMmDd}T12:00:00Z`))

export const formatarPct = (n: number): string => `${n.toLocaleString('pt-BR', { maximumFractionDigits: 1 })}%`

export const primeiraMaiuscula = (s: string): string => s.charAt(0).toUpperCase() + s.slice(1)

const hora = new Intl.DateTimeFormat('pt-BR', { hour: '2-digit', minute: '2-digit', timeZone: FUSO })
const diaMes = new Intl.DateTimeFormat('pt-BR', { day: '2-digit', month: '2-digit', timeZone: FUSO })

// "hoje às 09:03" ou "em 27/11". `hoje` é AAAA-MM-DD (vem do servidor, para o componente não ler o relógio).
export function formatarAtualizacao(iso: string, hoje: string): string {
  const d = new Date(iso)
  return diaLocal(iso) === hoje ? `hoje às ${hora.format(d)}` : `em ${diaMes.format(d)}`
}
