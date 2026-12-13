import { ROTAS_CONFIG } from './configuracoes'
import { conexaoBancariaLigada } from './recursos'
import { ACOES_POR_MODULO, type SecaoMenu } from './menu-lev'

// Para onde ir a partir das telas de Contas. Todas levam isso no ⋮ do cabeçalho (listas de ações abaixo) e nenhuma termina
// com cards de atalhos. Só dados, sem React.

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

// ⋮ da aba Mês: os mesmos dois grupos que ficavam em cards embaixo da tela (Analisar e Cuidar dos dados).
export const ACOES_MES: SecaoMenu[] = [
  {
    titulo: 'Analisar',
    itens: [
      { rotulo: 'Orçamentos por categoria', href: ROTAS_CONTAS.orcamentos, icone: 'orcamento' },
      { rotulo: 'Tags', href: ROTAS_CONTAS.tags, icone: 'tag' },
      { rotulo: 'Categorias', href: ROTAS_CONFIG.categorias, icone: 'categorias' },
    ],
  },
  {
    titulo: 'Cuidar dos dados',
    itens: [
      { rotulo: 'Lançar gasto ou entrada à mão', href: ROTAS_CONTAS.lancamento, icone: 'lancar' },
      { rotulo: 'Conferir lançamentos', href: ROTAS_CONTAS.conferencia, icone: 'conferir' },
      { rotulo: importar.rotulo, href: importar.href, icone: importar.icone },
      ...atalhoAdicionarBanco.map((a) => ({ rotulo: a.rotulo, href: a.href, icone: a.icone })),
    ],
  },
]

const datasDoCartao = { rotulo: 'Cartão: fechamento e vencimento', descricao: 'Os dias da fatura de cada cartão.', href: ROTAS_CONFIG.cartao, icone: 'cartao' } as const

// ⋮ da aba Cartão: o que ficava no card "Cuidar do cartão". O lançar à mão, que o ⋮ das telas de Contas sempre teve, continua em cima.
export const ACOES_CARTAO: SecaoMenu[] = [
  ...ACOES_POR_MODULO.contas,
  {
    titulo: 'Cuidar do cartão',
    itens: [
      { rotulo: datasDoCartao.rotulo, href: datasDoCartao.href, icone: datasDoCartao.icone },
      { rotulo: conferirFatura.rotulo, href: conferirFatura.href, icone: conferirFatura.icone },
      { rotulo: importar.rotulo, href: importar.href, icone: importar.icone },
    ],
  },
]

// ⋮ da tela de um cartão: a conferência da fatura já tem atalho no topo, então aqui ficam só as datas e a importação.
export const ACOES_CARTAO_DETALHE: SecaoMenu[] = [
  ...ACOES_POR_MODULO.contas,
  {
    titulo: 'Cuidar do cartão',
    itens: [
      { rotulo: datasDoCartao.rotulo, href: datasDoCartao.href, icone: datasDoCartao.icone },
      { rotulo: importar.rotulo, href: importar.href, icone: importar.icone },
    ],
  },
]

// ⋮ da tela de Investimentos: o que ficava no card Dados, embaixo da lista.
export const ACOES_INVESTIMENTOS: SecaoMenu[] = [
  ...ACOES_POR_MODULO.contas,
  {
    titulo: 'Dados',
    itens: [
      ...atalhoAdicionarBanco.map((a) => ({ rotulo: a.rotulo, href: a.href, icone: a.icone })),
      { rotulo: 'Nomes dos bancos', href: ROTAS_CONFIG.nomesDosBancos, icone: 'bancos' as const },
    ],
  },
]

// ⋮ da aba Saúde: leva ao que a tela só resume. O contador da Conferência mostra o estado sem precisar abrir (e a aba Saúde
// segue com a bolinha na barra de baixo). O dos orçamentos em alerta já aparece no card de orçamentos, por isso não se repete aqui.
export function acoesSaude({ conferir }: { conferir: number }): SecaoMenu[] {
  return [
    ...ACOES_POR_MODULO.contas,
    {
      titulo: 'Acompanhar',
      itens: [
        { rotulo: 'Orçamentos por categoria', href: ROTAS_CONTAS.orcamentos, icone: 'orcamento' },
        {
          rotulo: 'Conferir lançamentos',
          href: ROTAS_CONTAS.conferencia,
          icone: 'conferir',
          ...(conferir > 0 ? { valor: String(conferir), tom: 'atencao' as const, ponto: true } : {}),
        },
      ],
    },
  ]
}

// ⋮ da aba Pagar: o lançar à mão de sempre e o caminho para os avisos no celular (o card com as chaves ficava embaixo da lista de contas).
export const ACOES_PAGAR: SecaoMenu[] = [
  ...ACOES_POR_MODULO.contas,
  { titulo: null, itens: [{ rotulo: 'Avisos no celular', href: ROTAS_CONFIG.avisos, icone: 'avisos' }] },
]
