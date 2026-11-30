// Lista das ferramentas do Lev. Fica fora dos componentes para a home e os testes
// usarem a mesma fonte. Cada ferramenta só é "disponível" quando a tela existir.

export type FerramentaId = 'banco' | 'planejamento' | 'veiculo'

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
    id: 'veiculo',
    titulo: 'Cuidar do veículo',
    descricao: 'Registre abastecimento, troca de óleo, pneus e outros gastos.',
    disponivel: false,
  },
]
