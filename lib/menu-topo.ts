import { ROTAS_CONFIG } from './configuracoes'

// O que aparece no menu (☰) do topo azul. Só dados, sem React: o componente desenha e os testes conferem os caminhos.

export type IconeMenu = 'inicio' | 'lancar' | 'configuracoes' | 'categorias' | 'bancos' | 'cartao' | 'adicionar' | 'conferir' | 'importar'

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
      { rotulo: 'Configurações', href: ROTAS_CONFIG.inicio, icone: 'configuracoes' },
      { rotulo: 'Categorias', href: ROTAS_CONFIG.categorias, icone: 'categorias' },
      { rotulo: 'Nomes dos bancos', href: ROTAS_CONFIG.nomesDosBancos, icone: 'bancos' },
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
]
