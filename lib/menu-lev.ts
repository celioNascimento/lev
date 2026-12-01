import { ROTAS_CONFIG } from './configuracoes'
import { FERRAMENTAS } from './ferramentas'

// Os dois menus do cabeçalho dos módulos. Só dados, sem React: o componente desenha e os testes conferem os caminhos.
// ☰ (esquerda) = menu do Lev: para onde ir. ⋮ (direita) = ações da tela, que mudam conforme o módulo.

export type IconeMenu = 'inicio' | 'contas' | 'projetos' | 'configuracoes' | 'lancar' | 'categorias' | 'bancos' | 'cartao' | 'adicionar' | 'conferir' | 'importar'

// `href` nulo = ainda não existe (aparece apagado, com a `nota`).
export type ItemMenu = { rotulo: string; href: string | null; icone: IconeMenu; nota?: string }
export type SecaoMenu = { titulo: string | null; itens: ItemMenu[] }

export type ModuloId = 'contas' | 'projetos'

const rotaDe = (id: 'banco' | 'planejamento') => FERRAMENTAS.find((f) => f.id === id)?.href ?? '/'

// ☰: Início, os módulos do Lev e as configurações. O tema e o Sair ficam no fim da folha (componente).
export const MENU_LEV: SecaoMenu[] = [
  {
    titulo: null,
    itens: [
      { rotulo: 'Início', href: '/', icone: 'inicio' },
      { rotulo: 'Contas', href: rotaDe('banco'), icone: 'contas' },
      { rotulo: 'Projetos', href: rotaDe('planejamento'), icone: 'projetos' },
    ],
  },
  {
    titulo: 'Ajustes',
    itens: [{ rotulo: 'Configurações', href: ROTAS_CONFIG.inicio, icone: 'configuracoes' }],
  },
]

// ⋮: o que se pode fazer a partir das telas de cada módulo. Projetos ainda não tem ações (o ⋮ nem aparece).
export const ACOES_POR_MODULO: Record<ModuloId, SecaoMenu[]> = {
  contas: [
    {
      titulo: null,
      itens: [{ rotulo: 'Lançar gasto ou entrada à mão', href: '/contas/lancamento', icone: 'lancar' }],
    },
    {
      titulo: 'Ajustes',
      itens: [
        { rotulo: 'Categorias', href: ROTAS_CONFIG.categorias, icone: 'categorias' },
        { rotulo: 'Nomes dos bancos', href: ROTAS_CONFIG.nomesDosBancos, icone: 'bancos' },
        { rotulo: 'Contas que aparecem', href: ROTAS_CONFIG.contasQueAparecem, icone: 'contas' },
        { rotulo: 'Cartão: fechamento e vencimento', href: ROTAS_CONFIG.cartao, icone: 'cartao' },
      ],
    },
    {
      titulo: 'Dados',
      itens: [
        { rotulo: 'Adicionar outro banco', href: ROTAS_CONFIG.adicionarBanco, icone: 'adicionar' },
        { rotulo: 'Conferir fatura com o app', href: ROTAS_CONFIG.conferirFatura, icone: 'conferir' },
        { rotulo: 'Importar extratos', href: ROTAS_CONFIG.importar, icone: 'importar' },
      ],
    },
  ],
  projetos: [],
}
