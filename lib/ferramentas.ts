// Lista das ferramentas do Levia. Fica fora dos componentes para a home e os testes
// usarem a mesma fonte. Cada ferramenta só é "disponível" quando a tela existir.

import type { IconeLista, SecaoLista } from './lista-padrao'

export type FerramentaId = 'banco' | 'planejamento' | 'cofre' | 'quadro' | 'veiculo'

export type Ferramenta = {
  id: FerramentaId
  titulo: string
  descricao: string
  disponivel: boolean
  // O ícone da linha na lista da home (nome em `components/icones-lista.ts`).
  icone: IconeLista
  // Para onde o cartão leva quando a ferramenta já existe.
  href?: string
}

export const FERRAMENTAS: readonly Ferramenta[] = [
  {
    id: 'banco',
    icone: 'contas',
    titulo: 'Contas e movimentações',
    descricao: 'Conecte o banco e veja, em linguagem simples, o que entrou e o que saiu.',
    disponivel: true,
    href: '/contas',
  },
  {
    id: 'planejamento',
    icone: 'projetos',
    titulo: 'Projetos e planejamento',
    descricao: 'Planeje uma obra, compra ou viagem: itens, quanto gastar em cada mês e o que já foi feito.',
    disponivel: true,
    href: '/projetos',
  },
  {
    id: 'cofre',
    icone: 'cofre',
    titulo: 'Cofre de senhas',
    descricao: 'Guarde suas senhas e notas seguras, cifradas no seu aparelho: nem o Levia consegue ler.',
    disponivel: true,
    href: '/cofre',
  },
  {
    id: 'quadro',
    icone: 'quadro',
    titulo: 'Quadro da família',
    descricao: 'Agenda com convites, pedidos de permissão dos filhos, tarefas, lembretes e a lista de compras da casa.',
    disponivel: true,
    href: '/quadro',
  },
  {
    id: 'veiculo',
    icone: 'veiculo',
    titulo: 'Veículos',
    descricao: 'Carros e motos da casa: quilometragem, consumo, gastos, manutenção e vencimentos como IPVA e seguro.',
    disponivel: true,
    href: '/veiculos',
  },
]

// Veículos é só para adultos (o banco só libera adultos); filho e tablet não veem o cartão. Papel desconhecido (null) mostra tudo.
export function ferramentasDoPapel(papel: 'adulto' | 'filho' | 'quadro' | null): readonly Ferramenta[] {
  return papel === 'filho' || papel === 'quadro' ? FERRAMENTAS.filter((f) => f.id !== 'veiculo') : FERRAMENTAS
}

// A home mostra as ferramentas no modelo de lista (um card, uma linha por ferramenta). Ferramenta sem tela fica apagada, com "Em breve".
export function listaDasFerramentas(ferramentas: readonly Ferramenta[]): SecaoLista[] {
  return [
    {
      titulo: 'Ferramentas',
      itens: ferramentas.map((f) => ({
        rotulo: f.titulo,
        descricao: f.descricao,
        icone: f.icone,
        href: f.disponivel && f.href ? f.href : null,
        ...(f.disponivel ? {} : { nota: 'Em breve' }),
      })),
    },
  ]
}
