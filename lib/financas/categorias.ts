// Grupos em português e o mapa das categorias do Pluggy (inglês) para eles.

export const GRUPO_OUTROS = 'Outros'
export const GRUPO_PIX = 'Pix e transferências'

const GRUPOS_POR_CATEGORIA: Record<string, string> = {
  Groceries: 'Mercado',
  Pharmacy: 'Saúde',
  Dentist: 'Saúde',
  Healthcare: 'Saúde',
  'Gas stations': 'Carro e transporte',
  'Tolls and in vehicle payment': 'Carro e transporte',
  'Vehicle maintenance': 'Carro e transporte',
  Parking: 'Carro e transporte',
  'Taxi and ride-hailing': 'Carro e transporte',
  Housing: 'Casa e contas',
  Houseware: 'Casa e contas',
  Electricity: 'Casa e contas',
  Telecommunications: 'Casa e contas',
  Mobile: 'Casa e contas',
  Internet: 'Casa e contas',
  'Eating out': 'Comer fora',
  'Food delivery': 'Comer fora',
  'Food and drinks': 'Comer fora',
  Shopping: 'Compras',
  Clothing: 'Compras',
  'Office supplies': 'Compras',
  Bookstore: 'Compras',
  'Digital services': 'Assinaturas',
  Services: 'Serviços',
  'Gyms and fitness centers': 'Bem-estar',
  'Wellness and fitness': 'Bem-estar',
  Kindergarten: 'Educação',
  'Tax on financial operations': 'Impostos e taxas',
  Transfers: GRUPO_PIX,
}

export const GRUPOS = [...new Set(Object.values(GRUPOS_POR_CATEGORIA)), GRUPO_OUTROS]

export function grupoDaCategoria(categoria: string | null): string {
  if (!categoria) return GRUPO_OUTROS
  return GRUPOS_POR_CATEGORIA[categoria] ?? GRUPO_OUTROS
}

// Categorias do Pluggy que não são gasto nem entrada de verdade.
export const CATEGORIA_PAGAMENTO_FATURA = 'Credit card payment'
export const CATEGORIA_TRANSFERENCIA_PROPRIA = 'Same person transfer'
export const CATEGORIAS_INVESTIMENTO = ['Investments', 'Mutual funds']

// Categorias criadas pela pessoa: as de `categorias_usuario` (podem estar vazias) mais as que aparecem nas suas regras.
export function categoriasProprias(regras: { grupo: string }[], extras: string[] = []): string[] {
  return [...new Set([...extras, ...regras.map((r) => r.grupo)])]
    .filter((g) => !GRUPOS.includes(g))
    .sort((a, b) => a.localeCompare(b, 'pt-BR'))
}

// Categorias que a pessoa pode escolher: as do Lev mais as que ela mesma criou.
export function gruposDisponiveis(regras: { grupo: string }[], extras: string[] = []): string[] {
  return [...GRUPOS.filter((g) => g !== GRUPO_OUTROS), ...categoriasProprias(regras, extras)]
}
