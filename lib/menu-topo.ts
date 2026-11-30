// O que aparece no menu (☰) do topo azul. Só dados, sem React: o componente desenha e os testes conferem os caminhos.

export type IconeMenu = 'inicio' | 'lancar' | 'configuracoes' | 'categorias' | 'bancos' | 'cartao' | 'adicionar' | 'importar'

// `href` nulo = ainda não existe (aparece apagado, com a `nota`).
export type ItemMenu = { rotulo: string; href: string | null; icone: IconeMenu; nota?: string }
export type SecaoMenu = { titulo: string | null; itens: ItemMenu[] }

export const SECOES_MENU: SecaoMenu[] = [
  {
    titulo: null,
    itens: [
      { rotulo: 'Início', href: '/', icone: 'inicio' },
      { rotulo: 'Lançar gasto ou entrada à mão', href: '/contas/lancamento', icone: 'lancar' },
    ],
  },
  {
    titulo: 'Ajustes',
    itens: [
      { rotulo: 'Configurações', href: '/contas/configuracoes', icone: 'configuracoes' },
      { rotulo: 'Categorias', href: '/contas/categorias', icone: 'categorias' },
      { rotulo: 'Nomes dos bancos', href: '/contas/configuracoes#nomes-dos-bancos', icone: 'bancos' },
      { rotulo: 'Cartão: fechamento e vencimento', href: '/contas/configuracoes#cartao', icone: 'cartao' },
    ],
  },
  {
    titulo: 'Dados',
    itens: [
      { rotulo: 'Adicionar outro banco', href: '/contas/configuracoes#adicionar-banco', icone: 'adicionar' },
      { rotulo: 'Importar extratos', href: null, icone: 'importar', nota: 'em breve' },
    ],
  },
]
