// Grupos em português e o mapa das categorias do Pluggy (inglês) para eles.

export const GRUPO_OUTROS = 'Outros'
export const GRUPO_PIX = 'Pix e transferências'
// Onde caem os lançamentos que a pessoa não pode ver (presente oculto): entram nos totais, mas sem categoria.
export const GRUPO_EM_PROCESSAMENTO = 'Em processamento'
// Vale para gastos e para entradas (categoria de renda): a fatia não é categoria de verdade, então não abre tela, não tem teto e vem sempre por último.
export const ehEmProcessamento = (nome: string) => nome === GRUPO_EM_PROCESSAMENTO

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

type RegraComNatureza = { grupo: string; natureza?: 'gasto' | 'renda' }

// Categorias de gasto criadas pela pessoa: as de `categorias_usuario` (podem estar vazias) mais as que aparecem nas suas regras de gasto.
export function categoriasProprias(regras: RegraComNatureza[], extras: string[] = []): string[] {
  return [...new Set([...extras, ...regras.filter((r) => (r.natureza ?? 'gasto') === 'gasto').map((r) => r.grupo)])]
    .filter((g) => !GRUPOS.includes(g))
    .sort((a, b) => a.localeCompare(b, 'pt-BR'))
}

// Categorias que a pessoa pode escolher: as do Levia mais as que ela mesma criou.
export function gruposDisponiveis(regras: RegraComNatureza[], extras: string[] = []): string[] {
  return [...GRUPOS.filter((g) => g !== GRUPO_OUTROS), ...categoriasProprias(regras, extras)]
}

// ---- Categorias de renda ----

// Entrada que ainda não tem categoria de renda.
export const SEM_CATEGORIA_RENDA = 'Sem categoria'

// Sugestões prontas; a pessoa pode criar as dela (ex.: renda que vem de um negócio).
export const CATEGORIAS_RENDA_SUGERIDAS = ['Salário', '13º salário', 'Férias', 'Bônus/PLR', 'Rendimentos', 'Reembolso', 'Outras rendas']

// Categorias do banco (Pluggy) que o Levia já traduz sozinho para uma categoria de renda. A pessoa pode corrigir.
const RENDA_POR_CATEGORIA: Record<string, string> = {
  'Proceeds interests and dividends': 'Rendimentos',
  // O Pluggy chama assim o JCP/dividendo que cai na conta (ex.: TAEE11). Só vale em entrada: juros cobrados (saída) seguem como gasto.
  'Interests charged': 'Rendimentos',
}

export function rendaDaCategoria(categoria: string | null): string | null {
  if (!categoria) return null
  return RENDA_POR_CATEGORIA[categoria] ?? null
}

// Categorias de renda criadas pela pessoa: as de `categorias_renda_usuario` mais as que aparecem nas suas regras de renda.
export function categoriasDeRendaProprias(regras: RegraComNatureza[], extras: string[] = []): string[] {
  return [...new Set([...extras, ...regras.filter((r) => r.natureza === 'renda').map((r) => r.grupo)])]
    .filter((g) => !CATEGORIAS_RENDA_SUGERIDAS.includes(g) && g !== SEM_CATEGORIA_RENDA)
    .sort((a, b) => a.localeCompare(b, 'pt-BR'))
}

// Categorias de renda que a pessoa pode escolher: as sugeridas mais as que ela criou.
export function gruposDeRenda(regras: RegraComNatureza[], extras: string[] = []): string[] {
  return [...CATEGORIAS_RENDA_SUGERIDAS, ...categoriasDeRendaProprias(regras, extras)]
}
