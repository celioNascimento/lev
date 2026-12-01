import { ROTAS_CONFIG } from './configuracoes'
import { FERRAMENTAS } from './ferramentas'

// Os dois menus do cabeçalho dos módulos. Só dados, sem React: o componente desenha e os testes conferem os caminhos.
// ☰ (esquerda) = menu do Lev: para onde ir. ⋮ (direita) = ações da tela, que mudam conforme o módulo.

export type IconeMenu = 'novo' | 'orcamento' | 'plano' | 'inicio' | 'contas' | 'projetos' | 'configuracoes' | 'seguranca' | 'senha' | 'lancar' | 'categorias' | 'bancos' | 'cartao' | 'adicionar' | 'conferir' | 'importar' | 'tag' | 'evolucao' | 'lista'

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
    itens: [
      { rotulo: 'Configurações', href: ROTAS_CONFIG.inicio, icone: 'configuracoes' },
      { rotulo: 'Cadastrar outro aparelho', href: '/seguranca/configurar', icone: 'seguranca' },
      { rotulo: 'Trocar senha', href: '/seguranca/senha', icone: 'senha' },
    ],
  },
]

// ⋮: o que se pode fazer a partir das telas de cada módulo. Projetos tem ações por tela (abaixo); aqui fica o padrão do módulo.
export const ACOES_POR_MODULO: Record<ModuloId, SecaoMenu[]> = {
  contas: [
    {
      titulo: null,
      itens: [
        { rotulo: 'Lançar gasto ou entrada à mão', href: '/contas/lancamento', icone: 'lancar' },
        { rotulo: 'Tags (viagens, festas...)', href: '/contas/tags', icone: 'tag' },
      ],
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

// ⋮ da lista de projetos: criar um projeto abre a lista já com o formulário aberto.
export const ACOES_LISTA_PROJETOS: SecaoMenu[] = [{ titulo: null, itens: [{ rotulo: 'Novo projeto', href: '/projetos?novo=1', icone: 'novo' }] }]

// ⋮ da tela de um projeto: pula para cada parte da tela (âncoras). As configurações abrem numa folha (`painel` do cabeçalho).
export const ACOES_TELA_PROJETO: SecaoMenu[] = [
  {
    titulo: 'Ir para',
    itens: [
      { rotulo: 'Orçamento previsto', href: '#orcamento', icone: 'orcamento' },
      { rotulo: 'Plano por mês', href: '#plano', icone: 'plano' },
    ],
  },
]

// ⋮ da tela de Investimentos: pula para cada parte da tela (âncoras).
export const ACOES_TELA_INVESTIMENTOS: SecaoMenu[] = [
  {
    titulo: 'Ir para',
    itens: [
      { rotulo: 'Evolução', href: '#evolucao', icone: 'evolucao' },
      { rotulo: 'Suas aplicações', href: '#aplicacoes', icone: 'lista' },
    ],
  },
]
