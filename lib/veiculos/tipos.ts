// Tipos da ferramenta Veículos. Texto em português; nada aqui fala com o banco.

export const TIPOS_VEICULO = ['carro', 'moto'] as const
export type TipoVeiculo = (typeof TIPOS_VEICULO)[number]

export const COMBUSTIVEIS = ['gasolina', 'etanol', 'flex', 'diesel', 'eletrico'] as const
export type Combustivel = (typeof COMBUSTIVEIS)[number]

export const ROTULO_TIPO_VEICULO: Record<TipoVeiculo, string> = { carro: 'Carro', moto: 'Moto' }

export const ROTULO_COMBUSTIVEL: Record<Combustivel, string> = {
  gasolina: 'Gasolina',
  etanol: 'Etanol',
  flex: 'Flex',
  diesel: 'Diesel',
  eletrico: 'Elétrico',
}

export const ehTipoVeiculo = (v: unknown): v is TipoVeiculo => typeof v === 'string' && (TIPOS_VEICULO as readonly string[]).includes(v)
export const ehCombustivel = (v: unknown): v is Combustivel => typeof v === 'string' && (COMBUSTIVEIS as readonly string[]).includes(v)

export type Veiculo = {
  id: string
  tipo: TipoVeiculo
  apelido: string
  marca: string | null
  modelo: string | null
  ano: number | null
  placa: string | null
  combustivel: Combustivel | null
  valorCompra: number | null
  // AAAA-MM-DD
  dataCompra: string | null
  // Arquivado = vendido ou com baixa: sai da lista ativa, mas o histórico fica.
  arquivado: boolean
}

// "Marca Modelo · 2020", com o que existir. Vazio se não há nada.
export function descricaoDoVeiculo(v: Pick<Veiculo, 'marca' | 'modelo' | 'ano'>): string {
  const nome = [v.marca, v.modelo].filter(Boolean).join(' ')
  return [nome, v.ano ? String(v.ano) : ''].filter(Boolean).join(' · ')
}

// Placa no formato de exibição: ABC-1234 (modelo antigo) ou ABC1D23 (Mercosul).
export function formatarPlaca(placa: string): string {
  return /^[A-Z]{3}\d{4}$/.test(placa) ? `${placa.slice(0, 3)}-${placa.slice(3)}` : placa
}

// Separa os veículos ativos dos arquivados, mantendo a ordem recebida.
export function separarVeiculos<T extends { veiculo: { arquivado: boolean } }>(lista: readonly T[]): { ativos: T[]; arquivados: T[] } {
  const ativos: T[] = []
  const arquivados: T[] = []
  for (const v of lista) (v.veiculo.arquivado ? arquivados : ativos).push(v)
  return { ativos, arquivados }
}
