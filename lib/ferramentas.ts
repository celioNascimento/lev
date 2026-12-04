// Lista das ferramentas do Lev. Fica fora dos componentes para a home e os testes
// usarem a mesma fonte. Cada ferramenta só é "disponível" quando a tela existir.

export type FerramentaId = 'banco' | 'planejamento' | 'cofre' | 'quadro' | 'veiculo'

export type Ferramenta = {
  id: FerramentaId
  titulo: string
  descricao: string
  disponivel: boolean
  // Para onde o cartão leva quando a ferramenta já existe.
  href?: string
}

export const FERRAMENTAS: readonly Ferramenta[] = [
  {
    id: 'banco',
    titulo: 'Contas e movimentações',
    descricao: 'Conecte o banco e veja, em linguagem simples, o que entrou e o que saiu.',
    disponivel: true,
    href: '/contas',
  },
  {
    id: 'planejamento',
    titulo: 'Projetos e planejamento',
    descricao: 'Planeje uma obra, compra ou viagem: itens, quanto gastar em cada mês e o que já foi feito.',
    disponivel: true,
    href: '/projetos',
  },
  {
    id: 'cofre',
    titulo: 'Cofre de senhas',
    descricao: 'Guarde suas senhas e notas seguras, cifradas no seu aparelho: nem o Lev consegue ler.',
    disponivel: true,
    href: '/cofre',
  },
  {
    id: 'quadro',
    titulo: 'Quadro da família',
    descricao: 'Agenda com convites, pedidos de permissão dos filhos, tarefas, lembretes e a lista de compras da casa.',
    disponivel: true,
    href: '/quadro',
  },
  {
    id: 'veiculo',
    titulo: 'Veículos',
    descricao: 'Cadastre os carros e motos da casa. Vencimentos, revisões e consumo chegam em seguida.',
    disponivel: true,
    href: '/veiculos',
  },
]

// Veículos é só para adultos (o banco só libera adultos); filho e tablet não veem o cartão. Papel desconhecido (null) mostra tudo.
export function ferramentasDoPapel(papel: 'adulto' | 'filho' | 'quadro' | null): readonly Ferramenta[] {
  return papel === 'filho' || papel === 'quadro' ? FERRAMENTAS.filter((f) => f.id !== 'veiculo') : FERRAMENTAS
}
