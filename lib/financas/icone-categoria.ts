import { GRUPO_EM_PROCESSAMENTO, GRUPO_OUTROS, GRUPO_PIX, GRUPOS } from './categorias'

// Cada categoria tem um ícone e uma cor suave, para a lista de compras ser lida de relance. Só regra, sem React.

export type IconeCategoriaId = 'mercado' | 'saude' | 'carro' | 'casa' | 'comer' | 'compras' | 'assinaturas' | 'servicos' | 'bemestar' | 'educacao' | 'impostos' | 'pix' | 'processando' | 'outros'

const ICONE_POR_GRUPO: Record<string, IconeCategoriaId> = {
  Mercado: 'mercado',
  Saúde: 'saude',
  'Carro e transporte': 'carro',
  'Casa e contas': 'casa',
  'Comer fora': 'comer',
  Compras: 'compras',
  Assinaturas: 'assinaturas',
  Serviços: 'servicos',
  'Bem-estar': 'bemestar',
  Educação: 'educacao',
  'Impostos e taxas': 'impostos',
  [GRUPO_PIX]: 'pix',
  [GRUPO_EM_PROCESSAMENTO]: 'processando',
  [GRUPO_OUTROS]: 'outros',
}

// Fundos suaves (o ícone é sempre escuro por cima): valem nos dois temas.
export const CORES_CATEGORIA = ['#bfa89e', '#e8847c', '#7fc8b9', '#f3c06b', '#b48fd6', '#8db7e8', '#e5a0c0', '#a8cf8e', '#9fb0c9', '#f0a98a', '#c7d36f', '#7fc4d8'] as const

export function iconeDoGrupo(grupo: string): IconeCategoriaId {
  return ICONE_POR_GRUPO[grupo] ?? 'outros'
}

// As categorias do Levia têm uma cor cada (pela ordem da lista, para vizinhas não se parecerem); as criadas pela pessoa
// ganham sempre a mesma cor, por uma conta simples sobre as letras do nome.
// "Em processamento" é sempre cinza, para não parecer uma categoria de verdade.
export const COR_EM_PROCESSAMENTO = '#d4d4d8'

export function corDoGrupo(grupo: string): string {
  if (grupo === GRUPO_EM_PROCESSAMENTO) return COR_EM_PROCESSAMENTO
  const posicao = GRUPOS.indexOf(grupo)
  if (posicao >= 0) return CORES_CATEGORIA[posicao % CORES_CATEGORIA.length]
  let soma = 0
  for (const letra of grupo) soma = (soma * 31 + letra.charCodeAt(0)) % 9973
  return CORES_CATEGORIA[soma % CORES_CATEGORIA.length]
}
