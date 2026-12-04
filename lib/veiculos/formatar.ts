// Textos de km, consumo e quantidade dos veículos. O elétrico usa kWh no lugar de litros.

// dd/mm/aaaa a partir de AAAA-MM-DD (sem passar por Date, para não mudar o dia com o fuso).
export const dataBR = (iso: string): string => iso.split('-').reverse().join('/')

export const formatarKm = (km: number): string => `${km.toLocaleString('pt-BR')} km`

export const unidadeQuantidade = (eletrico: boolean): 'L' | 'kWh' => (eletrico ? 'kWh' : 'L')

const umaCasa = { minimumFractionDigits: 1, maximumFractionDigits: 1 }

// "11,2 km/l" (ou "km/kWh" no elétrico).
export const formatarConsumo = (valor: number, eletrico: boolean): string => `${valor.toLocaleString('pt-BR', umaCasa)} km/${eletrico ? 'kWh' : 'l'}`

// "38,5 L" (ou "kWh").
export const formatarQuantidade = (q: number, eletrico: boolean): string =>
  `${q.toLocaleString('pt-BR', { minimumFractionDigits: 0, maximumFractionDigits: 2 })} ${unidadeQuantidade(eletrico)}`
