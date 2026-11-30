// Tipos do módulo Projetos. Texto em português; nada aqui fala com o banco.

export const TIPOS_PROJETO = ['obra', 'compra', 'viagem', 'meta'] as const
export type TipoProjeto = (typeof TIPOS_PROJETO)[number]

export const STATUS_PROJETO = ['planejando', 'andando', 'concluido', 'cancelado'] as const
export type StatusProjeto = (typeof STATUS_PROJETO)[number]

export const ROTULO_TIPO: Record<TipoProjeto, string> = {
  obra: 'Obra ou reforma',
  compra: 'Compra grande',
  viagem: 'Viagem',
  meta: 'Meta de poupança',
}

export const ROTULO_STATUS: Record<StatusProjeto, string> = {
  planejando: 'Planejando',
  andando: 'Em andamento',
  concluido: 'Concluído',
  cancelado: 'Cancelado',
}

// A meta de poupança tem um pedaço próprio (alvo, data e saldo das fontes) que chega em outra entrega.
// Até lá, ela existe no banco mas não aparece como opção ao criar um projeto.
export const TIPOS_PARA_CRIAR: readonly TipoProjeto[] = ['obra', 'compra', 'viagem']

export const ehTipo = (v: unknown): v is TipoProjeto => typeof v === 'string' && (TIPOS_PROJETO as readonly string[]).includes(v)
export const ehStatus = (v: unknown): v is StatusProjeto => typeof v === 'string' && (STATUS_PROJETO as readonly string[]).includes(v)

export type Projeto = {
  id: string
  nome: string
  tipo: TipoProjeto
  status: StatusProjeto
  observacao: string | null
}

export type ItemProjeto = { id: string; projetoId: string; nome: string }

// Quanto se planeja gastar em um item em um mês (AAAA-MM).
export type PrevistoItem = { itemId: string; mes: string; valor: number }

// Nota livre de um mês do plano do projeto.
export type NotaMes = { projetoId: string; mes: string; nota: string }
