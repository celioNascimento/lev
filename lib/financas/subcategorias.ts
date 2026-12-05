// Subcategorias: o detalhe dentro de cada grupo (Casa e contas > Energia, Internet, Condomínio...). Funções puras.
// O Levia sugere algumas, preenche sozinho quando o banco informa a categoria, e a pessoa cria as suas ao corrigir uma compra.

// Categoria do Pluggy (inglês) -> subcategoria, dentro do grupo que `categorias.ts` já define para ela.
const SUB_POR_CATEGORIA: Record<string, string> = {
  Electricity: 'Energia',
  Internet: 'Internet',
  Mobile: 'Celular',
  Telecommunications: 'Telefonia e TV',
  'Gas stations': 'Combustível',
  'Vehicle maintenance': 'Manutenção',
  Parking: 'Estacionamento',
  'Tolls and in vehicle payment': 'Pedágio',
  'Taxi and ride-hailing': 'App de transporte',
  'Eating out': 'Restaurante',
  'Food delivery': 'Delivery',
  Pharmacy: 'Farmácia',
  Dentist: 'Consultas',
  Healthcare: 'Consultas',
  Clothing: 'Roupas',
  Bookstore: 'Livros e papelaria',
  'Office supplies': 'Livros e papelaria',
}

// O que aparece para escolher em cada grupo, além do que a pessoa criar. Condomínio, Água e Gás o banco não identifica:
// a pessoa ensina uma vez (por estabelecimento) e vale para as parecidas.
export const SUGESTOES_POR_GRUPO: Record<string, string[]> = {
  'Casa e contas': ['Condomínio', 'Energia', 'Água', 'Gás', 'Internet', 'Celular', 'Telefonia e TV'],
  'Carro e transporte': ['Combustível', 'Manutenção', 'Estacionamento', 'Pedágio', 'App de transporte'],
  'Comer fora': ['Restaurante', 'Delivery'],
  Saúde: ['Farmácia', 'Consultas'],
  Compras: ['Roupas', 'Livros e papelaria'],
}

export function subDaCategoria(categoria: string | null): string | null {
  return categoria ? (SUB_POR_CATEGORIA[categoria] ?? null) : null
}

// As subcategorias de um grupo para escolher: as sugeridas e as que a pessoa já criou nas suas regras.
export function subcategoriasDoGrupo(grupo: string, regras: { grupo: string; sub?: string }[] = []): string[] {
  const criadas = regras.filter((r) => r.grupo === grupo && r.sub).map((r) => r.sub as string)
  return [...new Set([...(SUGESTOES_POR_GRUPO[grupo] ?? []), ...criadas])]
}
