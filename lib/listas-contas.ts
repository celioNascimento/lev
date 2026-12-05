import { ROTAS_CONFIG } from './configuracoes'
import { conexaoBancariaLigada } from './recursos'
import type { SecaoLista } from './lista-padrao'

// As listas que ficam embaixo das telas de números de Contas (Mês, Cartão, Saúde e Investimentos).
// Cada tela mostra os números em cima e, embaixo, para onde ir a partir dali. Só dados, sem React.

export const ROTAS_CONTAS = {
  orcamentos: '/contas/orcamentos',
  tags: '/contas/tags',
  conferencia: '/contas/conferencia',
  lancamento: '/contas/lancamento',
} as const

const importar = { rotulo: 'Importar extratos', descricao: 'Traga extratos e faturas em arquivo (Nubank e XP).', href: ROTAS_CONFIG.importar, icone: 'importar' } as const
const adicionarBanco = { rotulo: 'Adicionar outro banco', descricao: 'Conecte um banco ou corretora e leia os dados de novo.', href: ROTAS_CONFIG.adicionarBanco, icone: 'adicionar' } as const
// Sem a conexão automática (versão pública), o atalho some das listas.
const atalhoAdicionarBanco = conexaoBancariaLigada() ? [adicionarBanco] : []
const conferirFatura = { rotulo: 'Conferir fatura com o app', descricao: 'Compare a fatura do cartão com o total do app e acerte as compras.', href: ROTAS_CONFIG.conferirFatura, icone: 'conferir' } as const

// Aba Mês.
export const LISTA_MES: SecaoLista[] = [
  {
    titulo: 'Analisar',
    itens: [
      { rotulo: 'Orçamentos por categoria', descricao: 'Quanto você pode gastar em cada categoria.', href: ROTAS_CONTAS.orcamentos, icone: 'orcamento' },
      { rotulo: 'Tags', descricao: 'Junte as compras de uma viagem, festa ou fase.', href: ROTAS_CONTAS.tags, icone: 'tag' },
      { rotulo: 'Categorias', descricao: 'Crie, renomeie ou apague as categorias dos gastos.', href: ROTAS_CONFIG.categorias, icone: 'categorias' },
    ],
  },
  {
    titulo: 'Cuidar dos dados',
    itens: [
      { rotulo: 'Lançar gasto ou entrada à mão', descricao: 'Dinheiro, Pix de fora ou o que o banco não trouxe.', href: ROTAS_CONTAS.lancamento, icone: 'lancar' },
      { rotulo: 'Conferir lançamentos', descricao: 'Repetidos, valores estranhos e pagamentos sem par.', href: ROTAS_CONTAS.conferencia, icone: 'conferir' },
      importar,
      ...atalhoAdicionarBanco,
    ],
  },
]

// Aba Cartão.
export const LISTA_CARTAO: SecaoLista[] = [
  {
    titulo: 'Cuidar do cartão',
    itens: [
      { rotulo: 'Cartão: fechamento e vencimento', descricao: 'Os dias da fatura de cada cartão.', href: ROTAS_CONFIG.cartao, icone: 'cartao' },
      conferirFatura,
      importar,
    ],
  },
]

// Tela de um cartão: a conferência da fatura já tem atalho no topo, então aqui ficam só as datas e a importação.
export const LISTA_CARTAO_DETALHE: SecaoLista[] = [
  {
    titulo: 'Cuidar do cartão',
    itens: [LISTA_CARTAO[0].itens[0], importar],
  },
]

// Aba Investimentos.
export const LISTA_INVESTIMENTOS: SecaoLista[] = [
  {
    titulo: 'Dados',
    itens: [
      ...atalhoAdicionarBanco,
      { rotulo: 'Nomes dos bancos', descricao: 'Um nome curto para suas contas, cartões e corretoras.', href: ROTAS_CONFIG.nomesDosBancos, icone: 'bancos' },
    ],
  },
]

// Aba Saúde: leva ao que a tela só resume. O contador da Conferência mostra o estado sem precisar abrir
// (o dos orçamentos em alerta já aparece no card de orçamentos, por isso não se repete aqui).
export function listaSaude({ conferir }: { conferir: number }): SecaoLista[] {
  return [
    {
      titulo: 'Acompanhar',
      itens: [
        {
          rotulo: 'Orçamentos por categoria',
          descricao: 'Todos os tetos, categoria por categoria.',
          href: ROTAS_CONTAS.orcamentos,
          icone: 'orcamento',
        },
        {
          rotulo: 'Conferir lançamentos',
          descricao: 'Repetidos, valores estranhos e pagamentos sem par.',
          href: ROTAS_CONTAS.conferencia,
          icone: 'conferir',
          ...(conferir > 0 ? { valor: String(conferir), tom: 'atencao' as const, ponto: true } : {}),
        },
      ],
    },
  ]
}
