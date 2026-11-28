const reais = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' })

export const formatarReais = (n: number): string => reais.format(n).replace(/ /g, ' ')

const dia = new Intl.DateTimeFormat('pt-BR', { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'UTC' })

// "2026-11-27" -> "sex., 27 de nov."
export const formatarDia = (aaaaMmDd: string): string => dia.format(new Date(`${aaaaMmDd}T12:00:00Z`))

export const formatarPct = (n: number): string => `${n.toLocaleString('pt-BR', { maximumFractionDigits: 1 })}%`

export const primeiraMaiuscula = (s: string): string => s.charAt(0).toUpperCase() + s.slice(1)
