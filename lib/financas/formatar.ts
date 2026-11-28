const reais = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' })

export const formatarReais = (n: number): string => reais.format(n).replace(/ /g, ' ')
